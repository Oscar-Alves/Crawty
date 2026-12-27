import logging
import threading
import time
from typing import Any, Dict, List, Optional, Set, Tuple
import requests

from backend.normalizer import MAX_FOTOS_IMOVEL, normalizar_imovel

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

# Mapeamento dos enums de property_type da API Kenlo/inGaia para (tipo, subtipo)
TIPOS_KENLO_MAP: Dict[str, Tuple[str, str]] = {
    "HOUSE": ("Casa", "Padrão"),
    "TWO_STORY_HOUSE": ("Casa", "Sobrado"),
    "CONDO_HOUSE": ("Casa", "Casa de Condomínio"),
    "VILLAGE": ("Casa", "Casa de Vila"),
    "ANNEX": ("Casa", "Edícula"),
    "OUTHOUSE": ("Casa", "Edícula"),
    "APARTMENT": ("Apartamento", "Padrão"),
    "PENTHOUSE_APARTMENT": ("Apartamento", "Cobertura"),
    "DUPLEX_APARTMENT": ("Apartamento", "Duplex/Triplex"),
    "TRIPLEX_APARTMENT": ("Apartamento", "Duplex/Triplex"),
    "GARDEN_APARTMENT": ("Apartamento", "Garden"),
    "FLAT": ("Apartamento", "Flat"),
    "LOFT": ("Apartamento", "Loft"),
    "STUDIO_APARTMENT": ("Apartamento", "Studio"),
    "STUDIO": ("Apartamento", "Studio"),
    "KITNET": ("Kitnet", "Kitnet"),
    "LAND": ("Terreno", "Terreno"),
    "AREA": ("Terreno", "Área"),
    "SMALL_FARM": ("Rural", "Chácara"),
    "SMALLHOLDING": ("Rural", "Sítio"),
    "FARM": ("Rural", "Fazenda"),
    "ROOM": ("Comercial", "Sala Comercial"),
    "OFFICE": ("Comercial", "Sala Comercial"),
    "POINT": ("Comercial", "Ponto Comercial"),
    "STORE": ("Comercial", "Loja"),
    "BUSINESS": ("Comercial", "Ponto Comercial"),
    "BUILDING": ("Comercial", "Prédio"),
    "HALL": ("Comercial", "Galpão/Depósito"),
    "SHED": ("Comercial", "Galpão/Depósito"),
    "WAREHOUSE": ("Comercial", "Galpão/Depósito"),
    "INN": ("Comercial", "Pousada"),
    "HOTEL": ("Comercial", "Hotel"),
    "BOX_GARAGE": ("Comercial", "Garagem/Box"),
}


class BaseKenloCrawler:
    """
    Crawler base para imobiliárias hospedadas na plataforma Kenlo / inGaia.
    Consome a API JSON pública `/api/listings/{a-venda|para-alugar}`.
    Não filtra por cidade: captura todos os imóveis da imobiliária.
    """

    _api_semaphore = threading.Semaphore(4)
    PAGE_SIZE = 48

    def __init__(
        self,
        site_url: str,
        imobiliaria_nome: str,
        prefixo_id: str,
        max_pages: int = 0,
    ):
        self.site_url = site_url.rstrip("/")
        self.imobiliaria_nome = imobiliaria_nome
        self.prefixo_id = prefixo_id
        self.max_pages = max_pages
        self.headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
            ),
            "Accept": "application/json, text/plain, */*",
            "Referer": f"{self.site_url}/",
        }
        self.session = requests.Session()
        self.session.headers.update(self.headers)

    @staticmethod
    def _primeiro_num(valor: Any, tipo: type = float):
        if valor is None:
            return tipo(0)
        if isinstance(valor, (list, tuple)):
            for elem in valor:
                if elem is not None:
                    try:
                        return tipo(float(str(elem).replace(",", ".").strip()))
                    except (ValueError, TypeError):
                        continue
            return tipo(0)
        try:
            return tipo(float(str(valor).replace(",", ".").strip()))
        except (ValueError, TypeError):
            return tipo(0)

    def _extrair_fotos(self, item: Dict[str, Any]) -> List[str]:
        fotos_raw = item.get("photos") or []
        fotos: List[str] = []
        vistos: Set[str] = set()
        for f in fotos_raw:
            if isinstance(f, dict):
                url = (
                    f.get("picture_thumb")
                    or f.get("picture_thumb_fallback")
                    or f.get("url")
                    or f.get("original")
                )
            elif isinstance(f, str):
                url = f
            else:
                url = None
            if url:
                url_str = str(url).strip()
                if url_str and url_str not in vistos:
                    vistos.add(url_str)
                    fotos.append(url_str)
            if len(fotos) >= MAX_FOTOS_IMOVEL:
                break
        return fotos

    def _mapear_tipo(self, item: Dict[str, Any]) -> Tuple[str, Optional[str]]:
        prop_type = str(item.get("property_type") or item.get("type") or "").strip().upper()
        if prop_type in TIPOS_KENLO_MAP:
            return TIPOS_KENLO_MAP[prop_type]
        type_str = str(item.get("type") or "").strip()
        if type_str and type_str.upper() != prop_type:
            return type_str, None
        return prop_type.replace("_", " ").title() if prop_type else "Imóvel", None

    def _requisitar_pagina(
        self,
        slug_modalidade: str,
        page: int,
        usar_expand: bool = True,
        max_tentativas: int = 3,
        timeout: int = 30,
    ) -> Optional[Dict[str, Any]]:
        if usar_expand:
            url = f"{self.site_url}/api/listings/{slug_modalidade}?expand=1&page={page}&size={self.PAGE_SIZE}"
        else:
            url = f"{self.site_url}/api/listings/{slug_modalidade}?page={page}&size={self.PAGE_SIZE}"

        for tentativa in range(1, max_tentativas + 1):
            try:
                with self._api_semaphore:
                    time.sleep(0.12)
                    response = self.session.get(url, timeout=timeout)

                if response.status_code == 200:
                    return response.json()

                if response.status_code == 422 and usar_expand:
                    logging.info(
                        "[%s] HTTP 422 com expand=1 na pág %d; tentando sem expand.",
                        self.imobiliaria_nome,
                        page,
                    )
                    return self._requisitar_pagina(
                        slug_modalidade, page, usar_expand=False, max_tentativas=max_tentativas, timeout=timeout
                    )

                if response.status_code == 404:
                    logging.info("[%s] Endpoint %s retornou 404.", self.imobiliaria_nome, url)
                    return None

                if response.status_code == 429 or response.status_code >= 500:
                    logging.warning(
                        "[%s] HTTP %s na tentativa %d/%d (pág %d).",
                        self.imobiliaria_nome,
                        response.status_code,
                        tentativa,
                        max_tentativas,
                        page,
                    )
                else:
                    logging.error(
                        "[%s] HTTP %s inesperado em %s: %s",
                        self.imobiliaria_nome,
                        response.status_code,
                        url,
                        response.text[:200],
                    )
                    return None
            except (requests.exceptions.Timeout, requests.exceptions.ConnectionError) as exc:
                logging.warning(
                    "[%s] %s na tentativa %d/%d (pág %d).",
                    self.imobiliaria_nome,
                    type(exc).__name__,
                    tentativa,
                    max_tentativas,
                    page,
                )
            except ValueError as exc:
                logging.warning("[%s] JSON inválido na pág %d: %s", self.imobiliaria_nome, page, exc)
                return None

            if tentativa < max_tentativas:
                time.sleep(1.5 * tentativa)

        return None

    def _padronizar_item(
        self,
        item: Dict[str, Any],
        modalidade_nome: str,
        ids_vistos: Set[str],
    ) -> Optional[Dict[str, Any]]:
        cod_raw = (
            item.get("property_full_reference")
            or item.get("reference")
            or item.get("code")
            or item.get("id")
        )
        cod = str(cod_raw or "").strip()
        if not cod:
            return None

        id_unico = f"{self.prefixo_id}_{cod}"
        if id_unico in ids_vistos:
            if modalidade_nome == "ALUGUEL" and f"{id_unico}_ALUG" not in ids_vistos:
                id_unico = f"{id_unico}_ALUG"
            else:
                return None
        ids_vistos.add(id_unico)

        preco_venda = self._primeiro_num(item.get("sale_price"), float)
        preco_aluguel = self._primeiro_num(item.get("rent_price"), float)
        preco = preco_aluguel if modalidade_nome == "ALUGUEL" else preco_venda

        rel_url = str(item.get("url") or "").strip()
        if rel_url.startswith("http"):
            link = rel_url
        elif rel_url:
            link = f"{self.site_url}/{rel_url.lstrip('/')}"
        else:
            link = f"{self.site_url}/imovel/{cod}"

        tipo, subtipo = self._mapear_tipo(item)
        bairro = item.get("neighborhood_display") or item.get("neighborhood") or "Não Informado"
        cidade = item.get("city") or "São José dos Campos"
        titulo = item.get("website_title") or item.get("title") or ""
        area_util = self._primeiro_num(item.get("area"), float)
        area_total = self._primeiro_num(item.get("total_area") or item.get("lot_area"), float)

        return normalizar_imovel({
            "id_unico": id_unico,
            "imobiliaria": self.imobiliaria_nome,
            "codigo_original": cod,
            "titulo": titulo,
            "modalidade": modalidade_nome,
            "tipo": tipo,
            "preco": preco,
            "bairro": bairro,
            "cidade": cidade,
            "quartos": self._primeiro_num(item.get("bedrooms"), int),
            "banheiros": self._primeiro_num(item.get("bathrooms"), int),
            "vagas": self._primeiro_num(item.get("garages"), int),
            "area_util": area_util,
            "area_total": area_total if area_total > 0 else area_util,
            "link": link,
            "fotos": self._extrair_fotos(item),
            "extras": {
                "subtipo": subtipo,
                "logradouro": item.get("street"),
                "estado": item.get("state"),
                "suites": self._primeiro_num(item.get("suites"), int),
                "condominio": self._primeiro_num(item.get("condo_fees"), float),
                "iptu": self._primeiro_num(item.get("iptu"), float),
                "property_type_raw": item.get("property_type"),
            },
        })

    def _coletar_modalidade(
        self,
        slug_modalidade: str,
        modalidade_nome: str,
        ids_vistos: Set[str],
    ) -> List[Dict[str, Any]]:
        logging.info("--- %s: %s ---", self.imobiliaria_nome, modalidade_nome)
        coletados: List[Dict[str, Any]] = []
        page = 1
        total_esperado: Optional[int] = None

        while True:
            if self.max_pages and page > self.max_pages:
                break

            dados = self._requisitar_pagina(slug_modalidade, page)
            if not dados or not isinstance(dados, dict):
                break

            itens = dados.get("data") or []
            if total_esperado is None:
                try:
                    total_esperado = int(dados.get("count") or 0)
                except (ValueError, TypeError):
                    total_esperado = 0

            if not itens:
                break

            for item in itens:
                if not isinstance(item, dict):
                    continue
                padronizado = self._padronizar_item(item, modalidade_nome, ids_vistos)
                if padronizado:
                    coletados.append(padronizado)

            if len(itens) < self.PAGE_SIZE:
                break
            if total_esperado and page * self.PAGE_SIZE >= total_esperado:
                break

            page += 1

        logging.info("[%s] %s: %d imóveis capturados (count API=%s).", self.imobiliaria_nome, modalidade_nome, len(coletados), total_esperado)
        return coletados

    def buscar_imoveis(self) -> List[Dict[str, Any]]:
        todos: List[Dict[str, Any]] = []
        ids_vistos: Set[str] = set()
        try:
            for slug, nome in (("a-venda", "VENDA"), ("para-alugar", "ALUGUEL")):
                todos.extend(self._coletar_modalidade(slug, nome, ids_vistos))
        finally:
            self.session.close()
        return todos
