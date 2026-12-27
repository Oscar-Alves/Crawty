import json
import logging
import re
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any, Dict, List, Optional, Set, Tuple
import requests

from backend.normalizer import MAX_FOTOS_IMOVEL, normalizar_imovel

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

_NEXT_DATA_RE = re.compile(
    r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>',
    re.DOTALL | re.IGNORECASE,
)


class GrupoKazaCrawler:
    """
    Crawler para o Grupo Kaza (https://www.grupokaza.com.br).
    Usa `__NEXT_DATA__` da página 1 para obter `buildId` e `totalPages`, e pagina
    via JSON rápido `/_next/data/{buildId}/imoveis.json?page={p}` (com fallback HTML).
    Não filtra por cidade: captura todos os imóveis da imobiliária.
    """

    SITE_URL = "https://www.grupokaza.com.br"
    IMOBILIARIA_NOME = "Grupo Kaza"
    PREFIXO_ID = "GrupoKaza"

    def __init__(self, max_pages: int = 0, max_workers: int = 4):
        self.max_pages = max_pages
        self.max_workers = max_workers
        self.headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
            ),
            "Accept": "text/html,application/json,*/*",
            "Referer": f"{self.SITE_URL}/imoveis",
        }
        self.session = requests.Session()
        self.session.headers.update(self.headers)

    @staticmethod
    def _to_float(valor: Any) -> float:
        if valor is None:
            return 0.0
        try:
            return float(str(valor).replace(",", ".").strip())
        except (ValueError, TypeError):
            return 0.0

    @staticmethod
    def _to_int(valor: Any) -> int:
        if valor is None:
            return 0
        try:
            return int(float(str(valor).replace(",", ".").strip()))
        except (ValueError, TypeError):
            return 0

    @staticmethod
    def _extrair_fotos(item: Dict[str, Any]) -> List[str]:
        candidatas: List[str] = []
        foto_principal = str(item.get("foto") or "").strip()
        if foto_principal:
            candidatas.append(foto_principal)

        thumbs_raw = item.get("fotos_thumb")
        if isinstance(thumbs_raw, str) and thumbs_raw.strip():
            for part in thumbs_raw.split(","):
                url = part.strip().replace("/foto_thumb/", "/foto_/")
                if url:
                    candidatas.append(url)
        elif isinstance(thumbs_raw, list):
            for part in thumbs_raw:
                url = str(part or "").strip().replace("/foto_thumb/", "/foto_/")
                if url:
                    candidatas.append(url)

        fotos: List[str] = []
        vistos: Set[str] = set()
        for url in candidatas:
            if url and url not in vistos:
                vistos.add(url)
                fotos.append(url)
            if len(fotos) >= MAX_FOTOS_IMOVEL:
                break
        return fotos

    def _carregar_pagina_html(self, page: int, max_tentativas: int = 3) -> Tuple[Optional[str], int, List[Dict[str, Any]]]:
        url = f"{self.SITE_URL}/imoveis?page={page}"
        for tentativa in range(1, max_tentativas + 1):
            try:
                resp = self.session.get(url, timeout=30)
                if resp.status_code != 200:
                    if tentativa < max_tentativas:
                        time.sleep(1.5 * tentativa)
                    continue
                match = _NEXT_DATA_RE.search(resp.text)
                if not match:
                    return None, 0, []
                data = json.loads(match.group(1))
                build_id = data.get("buildId")
                page_props = (data.get("props") or {}).get("pageProps") or {}
                total_pages = int(page_props.get("totalPages") or 0)
                props_raw = page_props.get("properties") or []
                itens = [x for x in props_raw if isinstance(x, dict) and x.get("id")]
                return build_id, total_pages, itens
            except (requests.exceptions.Timeout, requests.exceptions.ConnectionError) as exc:
                logging.warning("[%s] %s na pág HTML %d (tentativa %d/%d).", self.IMOBILIARIA_NOME, type(exc).__name__, page, tentativa, max_tentativas)
                if tentativa < max_tentativas:
                    time.sleep(1.5 * tentativa)
            except (ValueError, KeyError) as exc:
                logging.warning("[%s] Erro ao parsear HTML pág %d: %s", self.IMOBILIARIA_NOME, page, exc)
                return None, 0, []
        return None, 0, []

    def _carregar_pagina_json(self, build_id: Optional[str], page: int, max_tentativas: int = 3) -> List[Dict[str, Any]]:
        if not build_id:
            _, _, itens = self._carregar_pagina_html(page, max_tentativas=max_tentativas)
            return itens

        url = f"{self.SITE_URL}/_next/data/{build_id}/imoveis.json?page={page}"
        for tentativa in range(1, max_tentativas + 1):
            try:
                time.sleep(0.1)
                resp = self.session.get(url, timeout=30)
                if resp.status_code == 200:
                    data = resp.json()
                    page_props = data.get("pageProps") or {}
                    props_raw = page_props.get("properties") or []
                    return [x for x in props_raw if isinstance(x, dict) and x.get("id")]
                if resp.status_code == 404:
                    logging.info("[%s] _next/data 404 na pág %d; usando fallback HTML.", self.IMOBILIARIA_NOME, page)
                    _, _, itens = self._carregar_pagina_html(page, max_tentativas=2)
                    return itens
                if resp.status_code == 429 or resp.status_code >= 500:
                    logging.warning("[%s] HTTP %s na pág JSON %d (tentativa %d/%d).", self.IMOBILIARIA_NOME, resp.status_code, page, tentativa, max_tentativas)
                else:
                    return []
            except (requests.exceptions.Timeout, requests.exceptions.ConnectionError) as exc:
                logging.warning("[%s] %s na pág JSON %d (tentativa %d/%d).", self.IMOBILIARIA_NOME, type(exc).__name__, page, tentativa, max_tentativas)
            except ValueError as exc:
                logging.warning("[%s] JSON inválido na pág %d: %s", self.IMOBILIARIA_NOME, page, exc)
                return []

            if tentativa < max_tentativas:
                time.sleep(1.5 * tentativa)
        return []

    def _padronizar_registros(self, item: Dict[str, Any]) -> List[Dict[str, Any]]:
        cod = str(item.get("id") or "").strip()
        if not cod:
            return []

        loc_venda = str(item.get("locacao_venda") or "").strip().upper()
        mostra_venda = str(item.get("flag_mostra_site_ven") or "").strip().upper() in {"1", "S", "TRUE", "SIM"}
        mostra_alug = str(item.get("flag_mostra_site_loc") or "").strip().upper() in {"1", "S", "TRUE", "SIM"}
        preco_venda = self._to_float(item.get("valor"))
        preco_alug = self._to_float(item.get("valor_aluguel"))

        modalidades: List[Tuple[str, float]] = []
        if loc_venda == "V" or (mostra_venda and preco_venda > 0):
            modalidades.append(("VENDA", preco_venda))
        if loc_venda == "L" or (mostra_alug and preco_alug > 0):
            modalidades.append(("ALUGUEL", preco_alug))
        if not modalidades:
            if preco_venda > 0:
                modalidades.append(("VENDA", preco_venda))
            elif preco_alug > 0:
                modalidades.append(("ALUGUEL", preco_alug))
            else:
                modalidades.append(("ALUGUEL" if "L" in loc_venda else "VENDA", 0.0))

        tipo_raw = str(item.get("tipo_mae") or item.get("tipo_imovel") or "Imóvel").strip()
        subtipo_raw = str(item.get("tipo_imovel") or "").strip() or None
        bairro = item.get("bairro_nome") or item.get("nome_bairro") or "Não Informado"
        cidade = item.get("cidade") or "São José dos Campos"
        area_util = self._to_float(item.get("a_util"))
        area_total = max(
            self._to_float(item.get("a_total")),
            self._to_float(item.get("a_terreno")),
            self._to_float(item.get("a_area_maior")),
        )
        fotos = self._extrair_fotos(item)
        link = f"{self.SITE_URL}/imovel/{cod}"

        resultados: List[Dict[str, Any]] = []
        for idx, (modalidade, preco) in enumerate(modalidades):
            id_unico = f"{self.PREFIXO_ID}_{cod}"
            if idx > 0 and modalidade == "ALUGUEL":
                id_unico = f"{id_unico}_ALUG"

            resultados.append(
                normalizar_imovel({
                    "id_unico": id_unico,
                    "imobiliaria": self.IMOBILIARIA_NOME,
                    "codigo_original": cod,
                    "titulo": item.get("titulo") or "",
                    "modalidade": modalidade,
                    "tipo": tipo_raw,
                    "preco": preco,
                    "bairro": bairro,
                    "cidade": cidade,
                    "quartos": self._to_int(item.get("dormitorios")),
                    "banheiros": self._to_int(item.get("banheiros")),
                    "vagas": self._to_int(item.get("garagem")),
                    "area_util": area_util,
                    "area_total": area_total if area_total > 0 else area_util,
                    "link": link,
                    "fotos": list(fotos),
                    "extras": {
                        "subtipo": subtipo_raw,
                        "logradouro": item.get("endereco"),
                        "numero": item.get("numero"),
                        "estado": item.get("estado"),
                        "suites": self._to_int(item.get("suites")),
                        "condominio": self._to_float(item.get("condominio")),
                        "iptu": self._to_float(item.get("valor_iptu")),
                    },
                })
            )
        return resultados

    def buscar_imoveis(self) -> List[Dict[str, Any]]:
        logging.info("--- %s ---", self.IMOBILIARIA_NOME)
        todos: List[Dict[str, Any]] = []
        ids_vistos: Set[str] = set()
        try:
            build_id, total_pages, itens_p1 = self._carregar_pagina_html(1)
            if not itens_p1:
                logging.warning("[%s] Nenhum imóvel encontrado na página 1.", self.IMOBILIARIA_NOME)
                return []

            itens_brutos: List[Dict[str, Any]] = list(itens_p1)
            limite_paginas = total_pages if total_pages > 0 else 1
            if self.max_pages:
                limite_paginas = min(limite_paginas, self.max_pages)

            if limite_paginas > 1:
                paginas = list(range(2, limite_paginas + 1))
                with ThreadPoolExecutor(max_workers=self.max_workers) as executor:
                    futures = {
                        executor.submit(self._carregar_pagina_json, build_id, p): p
                        for p in paginas
                    }
                    for fut in as_completed(futures):
                        itens_brutos.extend(fut.result())

            for item in itens_brutos:
                for doc in self._padronizar_registros(item):
                    uid = doc.get("id_unico")
                    if uid and uid not in ids_vistos:
                        ids_vistos.add(uid)
                        todos.append(doc)

            logging.info(
                "[%s] %d imóveis capturados (%d/%d páginas).",
                self.IMOBILIARIA_NOME,
                len(todos),
                limite_paginas,
                total_pages or limite_paginas,
            )
        finally:
            self.session.close()
        return todos
