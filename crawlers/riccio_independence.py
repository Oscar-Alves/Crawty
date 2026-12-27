import json
import logging
import re
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any, Dict, List, Optional, Set, Tuple
import requests

from backend.normalizer import normalizar_imovel
from crawlers.vista_vale import (
    _dedup_fotos,
    _extrair_chunks_rsc,
    _extrair_valor_json_apos_chave,
    _to_float,
    _to_int,
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

_PROP_OBJ_MARKER = '"property":{"id":'
_RICCIO_HREF_RE = re.compile(r'href="(/imovel/[^"]+)"')
_RICCIO_PAGE_RE = re.compile(r'/imoveis\?page=(\d+)')


def _extrair_objetos_property(chunks: List[str]) -> List[Dict[str, Any]]:
    decoder = json.JSONDecoder()
    resultados: List[Dict[str, Any]] = []
    for chunk in chunks:
        pos = chunk.find(_PROP_OBJ_MARKER)
        while pos != -1:
            inicio_obj = pos + len('"property":')
            try:
                obj, fim = decoder.raw_decode(chunk, inicio_obj)
                if isinstance(obj, dict) and obj.get("id"):
                    resultados.append(obj)
                pos = chunk.find(_PROP_OBJ_MARKER, fim)
            except ValueError:
                pos = chunk.find(_PROP_OBJ_MARKER, inicio_obj + 1)
    return resultados


class RiccioCrawler:
    """
    Crawler para Riccio Imóveis (https://www.riccioimoveis.com.br — Next.js App Router).
    Extrai os objetos JSON `property` diretamente dos chunks RSC (`self.__next_f.push`).
    Não filtra por cidade: captura todos os imóveis da imobiliária.
    """

    SITE_URL = "https://www.riccioimoveis.com.br"
    IMOBILIARIA_NOME = "Riccio Imóveis"
    PREFIXO_ID = "Riccio"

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
    def _mapear_links(html_text: str) -> Dict[str, str]:
        mapa: Dict[str, str] = {}
        for rel in _RICCIO_HREF_RE.findall(html_text or ""):
            cod = rel.rstrip("/").rsplit("/", 1)[-1].strip()
            if cod and cod not in mapa:
                mapa[cod] = rel
        return mapa

    def _carregar_pagina(self, page: int, max_tentativas: int = 3) -> Tuple[List[Dict[str, Any]], int, Dict[str, str]]:
        url = f"{self.SITE_URL}/imoveis?page={page}"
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

                pags = [int(x) for x in _RICCIO_PAGE_RE.findall(resp.text)]
                total_paginas = max(pags) if pags else 1
                mapa_links = self._mapear_links(resp.text)
                chunks = _extrair_chunks_rsc(resp.text)
                props = _extrair_objetos_property(chunks)
                return props, total_paginas, mapa_links
            except (requests.exceptions.Timeout, requests.exceptions.ConnectionError) as exc:
                logging.warning("[%s] %s na pág %d (tentativa %d/%d).", self.IMOBILIARIA_NOME, type(exc).__name__, page, tentativa, max_tentativas)
                if tentativa < max_tentativas:
                    time.sleep(1.5 * tentativa)
        return [], 0, {}

    def _padronizar_item(
        self,
        item: Dict[str, Any],
        mapa_links: Dict[str, str],
        ids_vistos: Set[str],
    ) -> Optional[Dict[str, Any]]:
        cod = str(item.get("code") or item.get("id") or "").strip()
        if not cod:
            return None

        tx = str(item.get("transactionType") or "").strip().lower()
        mod = "ALUGUEL" if ("rent" in tx or "alug" in tx or "loca" in tx) else "VENDA"

        id_unico = f"{self.PREFIXO_ID}_{cod}"
        if id_unico in ids_vistos:
            if mod == "ALUGUEL" and f"{id_unico}_ALUG" not in ids_vistos:
                id_unico = f"{id_unico}_ALUG"
            else:
                return None
        ids_vistos.add(id_unico)

        rel_link = mapa_links.get(cod)
        link = f"{self.SITE_URL}{rel_link}" if rel_link else f"{self.SITE_URL}/imovel/{cod}"

        imgs_raw = ([item.get("image")] if item.get("image") else []) + (item.get("images") or [])
        fotos = _dedup_fotos(imgs_raw)

        area_util = _to_float(item.get("area"))
        area_total = _to_float(item.get("landArea")) or area_util
        tipo_raw = str(item.get("type") or "Imóvel").strip()

        return normalizar_imovel({
            "id_unico": id_unico,
            "imobiliaria": self.IMOBILIARIA_NOME,
            "codigo_original": cod,
            "titulo": str(item.get("title") or "").strip(),
            "modalidade": mod,
            "tipo": tipo_raw,
            "preco": _to_float(item.get("price")),
            "bairro": str(item.get("neighborhood") or "Não Informado").strip(),
            "cidade": str(item.get("city") or "São José dos Campos").strip(),
            "estado": str(item.get("state") or "").strip() or None,
            "quartos": _to_int(item.get("bedrooms")),
            "banheiros": _to_int(item.get("bathrooms")),
            "vagas": _to_int(item.get("parking")),
            "area_util": area_util,
            "area_total": area_total,
            "link": link,
            "fotos": fotos,
            "extras": {
                "subtipo": tipo_raw or None,
                "suites": _to_int(item.get("suites")),
                "logradouro": item.get("street") or None,
                "numero": item.get("streetNumber") or None,
                "estado": item.get("state") or None,
                "condominio": _to_float(item.get("condominiumFee")),
                "iptu": _to_float(item.get("iptu")),
                "empreendimento": item.get("developmentName") or None,
            },
        })

    def buscar_imoveis(self) -> List[Dict[str, Any]]:
        logging.info("--- %s (Next.js RSC) ---", self.IMOBILIARIA_NOME)
        todos: List[Dict[str, Any]] = []
        ids_vistos: Set[str] = set()
        try:
            props_p1, total_paginas, mapa_links = self._carregar_pagina(1)
            if not props_p1:
                logging.warning("[%s] Nenhum imóvel encontrado na página 1.", self.IMOBILIARIA_NOME)
                return []

            limite = min(total_paginas, self.max_pages) if self.max_pages else total_paginas
            todos_brutos = list(props_p1)
            if limite > 1:
                with ThreadPoolExecutor(max_workers=self.max_workers) as executor:
                    futures = [executor.submit(self._carregar_pagina, p) for p in range(2, limite + 1)]
                    for fut in as_completed(futures):
                        p_itens, _, p_links = fut.result()
                        todos_brutos.extend(p_itens)
                        mapa_links.update(p_links)

            for item in todos_brutos:
                doc = self._padronizar_item(item, mapa_links, ids_vistos)
                if doc:
                    todos.append(doc)

            logging.info("[%s] %d imóveis capturados (%d/%d pág(s)).", self.IMOBILIARIA_NOME, len(todos), limite, total_paginas)
        finally:
            self.session.close()
        return todos


class IndependenceCrawler:
    """
    Crawler para Independence Imóveis (https://www.independenceimoveis.com.br — Next.js App Router).
    Extrai os objetos JSON `property` diretamente dos chunks RSC em `/comprar?page={p}` e `/alugar?page={p}`.
    Não filtra por cidade: captura todos os imóveis da imobiliária.
    """

    SITE_URL = "https://www.independenceimoveis.com.br"
    IMOBILIARIA_NOME = "Independence Imóveis"
    PREFIXO_ID = "Independence"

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

    def _carregar_pagina(self, rota: str, page: int, max_tentativas: int = 3) -> Tuple[List[Dict[str, Any]], int]:
        url = f"{self.SITE_URL}{rota}?page={page}"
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
                total_paginas = 1
                for chunk in chunks:
                    if '"totalPages":' in chunk:
                        tp = _extrair_valor_json_apos_chave(chunk, "totalPages")
                        if isinstance(tp, (int, float)) and tp > 0:
                            total_paginas = max(total_paginas, int(tp))
                props = _extrair_objetos_property(chunks)
                return props, total_paginas
            except (requests.exceptions.Timeout, requests.exceptions.ConnectionError) as exc:
                logging.warning("[%s] %s (%s pág %d, tentativa %d/%d).", self.IMOBILIARIA_NOME, type(exc).__name__, rota, page, tentativa, max_tentativas)
                if tentativa < max_tentativas:
                    time.sleep(1.5 * tentativa)
        return [], 0

    def _padronizar_item(
        self,
        item: Dict[str, Any],
        modalidade_nome: str,
        ids_vistos: Set[str],
    ) -> Optional[Dict[str, Any]]:
        slug = str(item.get("slug") or "").strip()
        raw_id = str(item.get("id") or "").strip()
        if not slug and not raw_id:
            return None

        cod = slug.rstrip("/").rsplit("-", 1)[-1].upper() if slug else raw_id[:12].upper()
        if len(cod) > 16 or not re.match(r"^[A-Z0-9]+$", cod):
            cod = raw_id[:12].upper() if raw_id else cod[:16]

        id_unico = f"{self.PREFIXO_ID}_{cod}"
        if id_unico in ids_vistos:
            if modalidade_nome == "ALUGUEL" and f"{id_unico}_ALUG" not in ids_vistos:
                id_unico = f"{id_unico}_ALUG"
            else:
                return None
        ids_vistos.add(id_unico)

        preco = _to_float(item.get("price_rent")) if modalidade_nome == "ALUGUEL" else _to_float(item.get("price_sale"))
        link = f"{self.SITE_URL}/imoveis/{slug}" if slug else f"{self.SITE_URL}/imoveis/{raw_id}"

        imgs_raw = [
            img.get("url") if isinstance(img, dict) else img
            for img in (item.get("images") or [])
        ]
        fotos = _dedup_fotos(imgs_raw)

        tipo_raw = str(item.get("property_type") or "Imóvel").strip()
        area_util = _to_float(item.get("living_area"))
        area_total = _to_float(item.get("lot_area")) or area_util

        return normalizar_imovel({
            "id_unico": id_unico,
            "imobiliaria": self.IMOBILIARIA_NOME,
            "codigo_original": cod,
            "titulo": str(item.get("title") or "").strip(),
            "modalidade": modalidade_nome,
            "tipo": tipo_raw,
            "preco": preco,
            "bairro": str(item.get("neighborhood") or "Não Informado").strip(),
            "cidade": str(item.get("city") or "São José dos Campos").strip(),
            "quartos": _to_int(item.get("bedrooms")),
            "banheiros": _to_int(item.get("bathrooms")),
            "vagas": _to_int(item.get("garages")),
            "area_util": area_util,
            "area_total": area_total,
            "link": link,
            "fotos": fotos,
            "extras": {
                "subtipo": tipo_raw or None,
                "suites": _to_int(item.get("suites")),
                "logradouro": item.get("address") or None,
                "condominio": _to_float(item.get("price_condo")),
            },
        })

    def _coletar_rota(self, rota: str, modalidade_nome: str, ids_vistos: Set[str]) -> List[Dict[str, Any]]:
        logging.info("--- %s: %s (Next.js RSC) ---", self.IMOBILIARIA_NOME, modalidade_nome)
        props_p1, total_paginas = self._carregar_pagina(rota, 1)
        if not props_p1:
            return []

        limite = min(total_paginas, self.max_pages) if self.max_pages else total_paginas
        todos_brutos = list(props_p1)
        if limite > 1:
            with ThreadPoolExecutor(max_workers=self.max_workers) as executor:
                futures = [executor.submit(self._carregar_pagina, rota, p) for p in range(2, limite + 1)]
                for fut in as_completed(futures):
                    p_itens, _ = fut.result()
                    todos_brutos.extend(p_itens)

        coletados: List[Dict[str, Any]] = []
        for item in todos_brutos:
            doc = self._padronizar_item(item, modalidade_nome, ids_vistos)
            if doc:
                coletados.append(doc)

        logging.info("[%s] %s: %d imóveis capturados (%d/%d pág(s)).", self.IMOBILIARIA_NOME, modalidade_nome, len(coletados), limite, total_paginas)
        return coletados

    def buscar_imoveis(self) -> List[Dict[str, Any]]:
        todos: List[Dict[str, Any]] = []
        ids_vistos: Set[str] = set()
        try:
            for rota, mod in (("/comprar", "VENDA"), ("/alugar", "ALUGUEL")):
                todos.extend(self._coletar_rota(rota, mod, ids_vistos))
        finally:
            self.session.close()
        return todos
