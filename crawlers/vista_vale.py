import json
import logging
import math
import re
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any, Dict, List, Optional, Set, Tuple
import requests

from backend.normalizer import MAX_FOTOS_IMOVEL, normalizar_imovel

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

_NEXT_F_PUSH_RE = re.compile(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)', re.DOTALL)
_ADEMIR_HREF_RE = re.compile(r'href="(/imovel/[^"]+)"')


def _extrair_chunks_rsc(html_text: str) -> List[str]:
    chunks: List[str] = []
    for raw in _NEXT_F_PUSH_RE.findall(html_text or ""):
        try:
            chunks.append(json.loads(f'"{raw}"'))
        except ValueError:
            continue
    return chunks


def _extrair_valor_json_apos_chave(texto: str, chave: str) -> Any:
    """
    Encontra `"chave":` em `texto` e decodifica o valor JSON imediatamente após `:`
    usando `json.JSONDecoder().raw_decode`.
    """
    decoder = json.JSONDecoder()
    padrao = f'"{chave}":'
    pos = texto.find(padrao)
    while pos != -1:
        inicio = pos + len(padrao)
        while inicio < len(texto) and texto[inicio] in " \t\r\n":
            inicio += 1
        try:
            val, _ = decoder.raw_decode(texto, inicio)
            return val
        except ValueError:
            pos = texto.find(padrao, inicio)
    return None


def _to_float(valor: Any) -> float:
    if valor is None:
        return 0.0
    try:
        return float(str(valor).replace(",", ".").strip())
    except (ValueError, TypeError):
        return 0.0


def _to_int(valor: Any) -> int:
    if valor is None:
        return 0
    try:
        return int(float(str(valor).replace(",", ".").strip()))
    except (ValueError, TypeError):
        return 0


def _dedup_fotos(urls: List[Any]) -> List[str]:
    fotos: List[str] = []
    vistos: Set[str] = set()
    for u in urls:
        if not u:
            continue
        s = str(u).strip()
        low = s.lower()
        if not s or "sem-foto" in low or "sem_foto" in low or "placeholder" in low:
            continue
        if s not in vistos:
            vistos.add(s)
            fotos.append(s)
        if len(fotos) >= MAX_FOTOS_IMOVEL:
            break
    return fotos


class AmagaiCrawler:
    """
    Crawler para Amagai Imóveis (https://www.amagai.com.br — Vista CRM + Next.js App Router).
    Extrai os dados diretamente do JSON dos chunks RSC (`self.__next_f.push`) em `/s?page={p}`.
    Não filtra por cidade: captura todos os imóveis da imobiliária.
    """

    SITE_URL = "https://www.amagai.com.br"
    IMOBILIARIA_NOME = "Amagai Imóveis"
    PREFIXO_ID = "Amagai"

    def __init__(self, max_pages: int = 0, max_workers: int = 4):
        self.max_pages = max_pages
        self.max_workers = max_workers
        self.headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
            ),
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
        }
        self.session = requests.Session()
        self.session.headers.update(self.headers)

    def _carregar_pagina(self, page: int, max_tentativas: int = 3) -> Tuple[List[Dict[str, Any]], int]:
        url = f"{self.SITE_URL}/s?page={page}"
        for tentativa in range(1, max_tentativas + 1):
            try:
                if page > 1:
                    time.sleep(0.1)
                resp = self.session.get(url, timeout=30)
                if resp.status_code != 200:
                    if resp.status_code == 404:
                        return [], 0
                    if tentativa < max_tentativas:
                        time.sleep(1.5 * tentativa)
                    continue

                chunks = _extrair_chunks_rsc(resp.text)
                for chunk in chunks:
                    if '"paginacao":' not in chunk:
                        continue
                    pag = _extrair_valor_json_apos_chave(chunk, "paginacao")
                    total_paginas = int(pag.get("paginas") or 1) if isinstance(pag, dict) else 1
                    imoveis = (
                        _extrair_valor_json_apos_chave(chunk, "imoveis")
                        or _extrair_valor_json_apos_chave(chunk, "properties")
                        or _extrair_valor_json_apos_chave(chunk, "data")
                    )
                    if isinstance(imoveis, list) and imoveis:
                        return [x for x in imoveis if isinstance(x, dict) and x.get("codigo")], total_paginas
                    # Caso a chave da lista tenha outro nome, localiza o array com "codigo" + "valorVenda"
                    decoder = json.JSONDecoder()
                    m = re.search(r'\[\{"areaTotal":', chunk)
                    if not m:
                        m = re.search(r'\[\{[^]]*"valorVenda":', chunk)
                    if m:
                        try:
                            arr, _ = decoder.raw_decode(chunk, m.start())
                            if isinstance(arr, list):
                                return [x for x in arr if isinstance(x, dict) and x.get("codigo")], total_paginas
                        except ValueError:
                            pass
                return [], 0
            except (requests.exceptions.Timeout, requests.exceptions.ConnectionError) as exc:
                logging.warning("[%s] %s na pág %d (tentativa %d/%d).", self.IMOBILIARIA_NOME, type(exc).__name__, page, tentativa, max_tentativas)
                if tentativa < max_tentativas:
                    time.sleep(1.5 * tentativa)
        return [], 0

    def _padronizar_item(self, item: Dict[str, Any]) -> List[Dict[str, Any]]:
        cod = str(item.get("codigo") or "").strip()
        if not cod:
            return []

        valor_venda = _to_float(item.get("valorVenda"))
        valor_locacao = _to_float(item.get("valorLocacao"))
        modalidades: List[Tuple[str, float]] = []
        if valor_venda > 0:
            modalidades.append(("VENDA", valor_venda))
        if valor_locacao > 0:
            modalidades.append(("ALUGUEL", valor_locacao))
        if not modalidades:
            modalidades.append(("VENDA", 0.0))

        categoria = str(item.get("categoria") or "Imóvel").strip()
        bairro = str(item.get("bairro") or "Não Informado").strip()
        cidade = str(item.get("cidade") or "Jacareí").strip()
        empreendimento = str(item.get("empreendimento") or "").strip()
        titulo = (
            f"{categoria} - {empreendimento} em {bairro}, {cidade}"
            if empreendimento
            else f"{categoria} em {bairro}, {cidade}"
        )
        area_total = _to_float(item.get("areaTotal"))
        area_util = _to_float(item.get("areaPrivativa") or item.get("areaUtil"))
        fotos = _dedup_fotos([item.get("foto")])
        link = f"{self.SITE_URL}/imovel/{cod}"

        docs: List[Dict[str, Any]] = []
        for idx, (modalidade, preco) in enumerate(modalidades):
            id_unico = f"{self.PREFIXO_ID}_{cod}"
            if idx > 0 and modalidade == "ALUGUEL":
                id_unico = f"{id_unico}_ALUG"
            docs.append(
                normalizar_imovel({
                    "id_unico": id_unico,
                    "imobiliaria": self.IMOBILIARIA_NOME,
                    "codigo_original": cod,
                    "titulo": titulo,
                    "modalidade": modalidade,
                    "tipo": categoria,
                    "preco": preco,
                    "bairro": bairro,
                    "cidade": cidade,
                    "quartos": _to_int(item.get("dormitorios")),
                    "banheiros": _to_int(item.get("banheiros")),
                    "vagas": _to_int(item.get("vagas")),
                    "area_util": area_util,
                    "area_total": area_total if area_total > 0 else area_util,
                    "link": link,
                    "fotos": list(fotos),
                    "extras": {
                        "subtipo": categoria or None,
                        "suites": _to_int(item.get("suites")),
                        "estado": item.get("uf"),
                        "empreendimento": empreendimento or None,
                    },
                })
            )
        return docs

    def buscar_imoveis(self) -> List[Dict[str, Any]]:
        logging.info("--- %s (Vista/Next.js) ---", self.IMOBILIARIA_NOME)
        todos: List[Dict[str, Any]] = []
        ids_vistos: Set[str] = set()
        try:
            itens_p1, total_paginas = self._carregar_pagina(1)
            if not itens_p1:
                logging.warning("[%s] Nenhum imóvel encontrado na página 1.", self.IMOBILIARIA_NOME)
                return []

            itens_brutos = list(itens_p1)
            limite = total_paginas if total_paginas > 0 else 1
            if self.max_pages:
                limite = min(limite, self.max_pages)

            if limite > 1:
                with ThreadPoolExecutor(max_workers=self.max_workers) as executor:
                    futures = [executor.submit(self._carregar_pagina, p) for p in range(2, limite + 1)]
                    for fut in as_completed(futures):
                        itens_p, _ = fut.result()
                        itens_brutos.extend(itens_p)

            for item in itens_brutos:
                for doc in self._padronizar_item(item):
                    uid = doc.get("id_unico")
                    if uid and uid not in ids_vistos:
                        ids_vistos.add(uid)
                        todos.append(doc)

            logging.info("[%s] %d imóveis capturados (%d/%d pág(s)).", self.IMOBILIARIA_NOME, len(todos), limite, total_paginas or limite)
        finally:
            self.session.close()
        return todos


class AdemirCrawler:
    """
    Crawler para Ademir Imóveis (https://ademirimoveis.com.br — Loft/Vista CRM + Next.js App Router).
    Extrai os dados diretamente do JSON dos chunks RSC (`self.__next_f.push`) em
    `/busca?finalidade={Venda|Aluguel}&page={p}`.
    Não filtra por cidade: captura todos os imóveis da imobiliária.
    """

    SITE_URL = "https://ademirimoveis.com.br"
    IMOBILIARIA_NOME = "Ademir Imóveis"
    PREFIXO_ID = "Ademir"

    def __init__(self, max_pages: int = 0, max_workers: int = 4):
        self.max_pages = max_pages
        self.max_workers = max_workers
        self.headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
            ),
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
        }
        self.session = requests.Session()
        self.session.headers.update(self.headers)

    @staticmethod
    def _extrair_mapa_links(html_text: str) -> Dict[str, str]:
        mapa: Dict[str, str] = {}
        for rel in _ADEMIR_HREF_RE.findall(html_text or ""):
            cod = rel.rstrip("/").rsplit("-", 1)[-1].strip()
            if cod and cod not in mapa:
                mapa[cod] = rel
        return mapa

    def _carregar_pagina(
        self, finalidade: str, page: int, max_tentativas: int = 3
    ) -> Tuple[List[Dict[str, Any]], int, Dict[str, str]]:
        url = f"{self.SITE_URL}/busca?finalidade={finalidade}&page={page}"
        for tentativa in range(1, max_tentativas + 1):
            try:
                if page > 1:
                    time.sleep(0.1)
                resp = self.session.get(url, timeout=30)
                if resp.status_code != 200:
                    if resp.status_code == 404:
                        return [], 0, {}
                    if tentativa < max_tentativas:
                        time.sleep(1.5 * tentativa)
                    continue

                mapa_links = self._extrair_mapa_links(resp.text)
                chunks = _extrair_chunks_rsc(resp.text)
                total = 0
                props: List[Dict[str, Any]] = []
                for chunk in chunks:
                    if '"total":' in chunk and total == 0:
                        t_val = _extrair_valor_json_apos_chave(chunk, "total")
                        if isinstance(t_val, (int, float)) and t_val > 0:
                            total = int(t_val)
                    if '"properties":' in chunk and not props:
                        p_val = _extrair_valor_json_apos_chave(chunk, "properties")
                        if isinstance(p_val, list):
                            props = [x for x in p_val if isinstance(x, dict) and x.get("Codigo")]
                return props, total, mapa_links
            except (requests.exceptions.Timeout, requests.exceptions.ConnectionError) as exc:
                logging.warning(
                    "[%s] %s (%s pág %d, tentativa %d/%d).",
                    self.IMOBILIARIA_NOME,
                    type(exc).__name__,
                    finalidade,
                    page,
                    tentativa,
                    max_tentativas,
                )
                if tentativa < max_tentativas:
                    time.sleep(1.5 * tentativa)
        return [], 0, {}

    def _padronizar_item(
        self,
        item: Dict[str, Any],
        modalidade_nome: str,
        mapa_links: Dict[str, str],
        ids_vistos: Set[str],
    ) -> Optional[Dict[str, Any]]:
        cod = str(item.get("Codigo") or "").strip()
        if not cod:
            return None

        id_unico = f"{self.PREFIXO_ID}_{cod}"
        if id_unico in ids_vistos:
            if modalidade_nome == "ALUGUEL" and f"{id_unico}_ALUG" not in ids_vistos:
                id_unico = f"{id_unico}_ALUG"
            else:
                return None
        ids_vistos.add(id_unico)

        preco = _to_float(item.get("ValorLocacao")) if modalidade_nome == "ALUGUEL" else _to_float(item.get("ValorVenda"))
        if preco <= 0:
            preco = _to_float(item.get("ValorLocacaoPromocional")) if modalidade_nome == "ALUGUEL" else _to_float(item.get("ValorVendaPromocional"))

        rel_link = mapa_links.get(cod)
        link = f"{self.SITE_URL}{rel_link}" if rel_link else f"{self.SITE_URL}/imovel/{cod}"

        categoria = str(item.get("Categoria") or "Imóvel").strip()
        bairro = str(item.get("BairroComercial") or item.get("Bairro") or "Não Informado").strip()
        cidade = str(item.get("Cidade") or "Jacareí").strip()
        area_util = _to_float(item.get("AreaPrivativa"))
        area_total = _to_float(item.get("AreaTotal"))

        vitrine = item.get("Vitrine") if isinstance(item.get("Vitrine"), list) else []
        fotos_raw = ([item.get("FotoDestaque")] if item.get("FotoDestaque") else []) + vitrine
        fotos = _dedup_fotos(fotos_raw)

        banheiros = _to_int(item.get("TotalBanheiros")) or _to_int(item.get("BanheiroSocialQtd"))
        return normalizar_imovel({
            "id_unico": id_unico,
            "imobiliaria": self.IMOBILIARIA_NOME,
            "codigo_original": cod,
            "titulo": str(item.get("TituloSite") or "").strip(),
            "modalidade": modalidade_nome,
            "tipo": categoria,
            "preco": preco,
            "bairro": bairro,
            "cidade": cidade,
            "quartos": _to_int(item.get("Dormitorios")),
            "banheiros": banheiros,
            "vagas": _to_int(item.get("Vagas")),
            "area_util": area_util,
            "area_total": area_total if area_total > 0 else area_util,
            "link": link,
            "fotos": fotos,
            "extras": {
                "subtipo": categoria or None,
                "suites": _to_int(item.get("Suites")),
                "logradouro": item.get("Endereco") or None,
                "estado": item.get("UF") or None,
                "empreendimento": item.get("Empreendimento") or None,
            },
        })

    def _coletar_modalidade(self, finalidade: str, modalidade_nome: str, ids_vistos: Set[str]) -> List[Dict[str, Any]]:
        logging.info("--- %s: %s (Loft/Vista) ---", self.IMOBILIARIA_NOME, modalidade_nome)
        props_p1, total, mapa_links = self._carregar_pagina(finalidade, 1)
        if not props_p1:
            return []

        per_page = max(len(props_p1), 12)
        total_paginas = math.ceil(total / per_page) if total > 0 else 1
        limite = min(total_paginas, self.max_pages) if self.max_pages else total_paginas

        todos_brutos = list(props_p1)
        if limite > 1:
            with ThreadPoolExecutor(max_workers=self.max_workers) as executor:
                futures = [executor.submit(self._carregar_pagina, finalidade, p) for p in range(2, limite + 1)]
                for fut in as_completed(futures):
                    p_itens, _, p_links = fut.result()
                    todos_brutos.extend(p_itens)
                    mapa_links.update(p_links)

        coletados: List[Dict[str, Any]] = []
        for item in todos_brutos:
            doc = self._padronizar_item(item, modalidade_nome, mapa_links, ids_vistos)
            if doc:
                coletados.append(doc)

        logging.info(
            "[%s] %s: %d imóveis capturados (%d/%d pág(s), total=%d).",
            self.IMOBILIARIA_NOME,
            modalidade_nome,
            len(coletados),
            limite,
            total_paginas,
            total,
        )
        return coletados

    def buscar_imoveis(self) -> List[Dict[str, Any]]:
        todos: List[Dict[str, Any]] = []
        ids_vistos: Set[str] = set()
        try:
            for fin, nome in (("Venda", "VENDA"), ("Aluguel", "ALUGUEL")):
                todos.extend(self._coletar_modalidade(fin, nome, ids_vistos))
        finally:
            self.session.close()
        return todos
