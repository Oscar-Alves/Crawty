import logging
import re
import time
from typing import Any, Dict, List, Optional, Set, Tuple
from urllib.parse import urljoin
import requests
from bs4 import BeautifulSoup, Tag

from backend.normalizer import (
    CIDADES_CANONICAS,
    MAX_FOTOS_IMOVEL,
    _chave_comparacao,
    normalizar_imovel,
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

_COD_URL_RE = re.compile(r"/imovel/(\d+)(?:/|$)")
_BRL_NUM_RE = re.compile(r"(\d[\d\.]*(?:,\d{1,2})?)")
_NUM_RE = re.compile(r"(\d+(?:[.,]\d+)?)")
_SUITE_TITLE_RE = re.compile(r"(\d+)\s*su[ií]tes?", re.IGNORECASE)


def _parse_brl(texto: Optional[str]) -> float:
    if not texto:
        return 0.0
    low = str(texto).lower()
    if "consulta" in low:
        return 0.0
    m = _BRL_NUM_RE.search(str(texto))
    if not m:
        return 0.0
    bruto = m.group(1).replace(".", "").replace(",", ".")
    try:
        return float(bruto)
    except ValueError:
        return 0.0


def _parse_num(texto: Optional[str]) -> float:
    if not texto:
        return 0.0
    m = _NUM_RE.search(str(texto))
    if not m:
        return 0.0
    raw = m.group(1)
    bruto = raw.replace(".", "").replace(",", ".") if ("," in raw and "." in raw) else raw.replace(",", ".")
    try:
        return float(bruto)
    except ValueError:
        return 0.0


def _separar_localizacao_imobibrasil(texto: str, cidade_padrao: str = "Jacareí") -> Tuple[str, str]:
    """
    Ex.: 'Vila Romana, Jacareí / SP' -> ('Vila Romana', 'Jacareí')
    Se houver apenas um segmento e ele não for uma cidade conhecida (ex.: 'Veraneio Ijal'
    ou 'Cidade Salvador' sem cidade cadastrada), trata-o como bairro e usa `cidade_padrao`.
    """
    limpo = re.sub(r"\s+", " ", (texto or "").strip())
    if not limpo:
        return "Não Informado", cidade_padrao
    tem_uf = bool(re.search(r"\s*(?:/|-)\s*[A-Za-z]{2}\s*$", limpo))
    limpo = re.sub(r"\s*/\s*[A-Za-z]{2}\s*$", "", limpo)
    limpo = re.sub(r"\s*-\s*[A-Za-z]{2}\s*$", "", limpo)
    limpo = limpo.strip(" ,.-/")
    if not limpo:
        return "Não Informado", cidade_padrao
    if "," in limpo:
        bairro, cidade = limpo.rsplit(",", 1)
        bairro_s = bairro.strip() or "Não Informado"
        cidade_s = cidade.strip() or cidade_padrao
        return bairro_s, cidade_s
    if tem_uf or _chave_comparacao(limpo) in CIDADES_CANONICAS:
        return "Não Informado", limpo
    return limpo, cidade_padrao


class BaseImobiBrasilCrawler:
    """
    Crawler base para imobiliárias na plataforma ImobiBrasil.
    Usa `/imovel/venda/?pag={p}` (VENDA) e `/imovel/locacao/?pag={p}` (ALUGUEL).
    (Não usa `/imovel/aluguel/`, pois nessa plataforma ela retorna anúncios de venda.)
    Não filtra por cidade: captura todos os imóveis da imobiliária.
    """

    def __init__(
        self,
        site_url: str,
        imobiliaria_nome: str,
        prefixo_id: str,
        max_pages: int = 0,
        cidade_padrao: str = "Jacareí",
    ):
        self.site_url = site_url.rstrip("/")
        self.imobiliaria_nome = imobiliaria_nome
        self.prefixo_id = prefixo_id
        self.max_pages = max_pages
        self.cidade_padrao = cidade_padrao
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

    def _baixar_pagina(self, slug_mod: str, page: int, max_tentativas: int = 3, timeout: int = 30) -> Optional[str]:
        url = f"{self.site_url}/imovel/{slug_mod}/?pag={page}"
        for tentativa in range(1, max_tentativas + 1):
            try:
                time.sleep(0.15)
                resp = self.session.get(url, timeout=timeout)
                if resp.status_code == 200:
                    return resp.text
                if resp.status_code == 404:
                    return None
                if resp.status_code == 429 or resp.status_code >= 500:
                    logging.warning(
                        "[%s] HTTP %s em %s (tentativa %d/%d).",
                        self.imobiliaria_nome,
                        resp.status_code,
                        url,
                        tentativa,
                        max_tentativas,
                    )
                else:
                    logging.error("[%s] HTTP %s inesperado em %s.", self.imobiliaria_nome, resp.status_code, url)
                    return None
            except (requests.exceptions.Timeout, requests.exceptions.ConnectionError) as exc:
                logging.warning(
                    "[%s] %s em %s (tentativa %d/%d).",
                    self.imobiliaria_nome,
                    type(exc).__name__,
                    url,
                    tentativa,
                    max_tentativas,
                )
            if tentativa < max_tentativas:
                time.sleep(1.5 * tentativa)
        return None

    def _parse_card(self, card: Tag, modalidade_nome: str, ids_vistos: Set[str]) -> Optional[Dict[str, Any]]:
        a_img = card.select_one("a.imovelcard__img")
        rel_link = str(card.get("data-link") or (a_img.get("href") if a_img else "") or "").strip()
        if not rel_link:
            return None

        m_cod = _COD_URL_RE.search(rel_link)
        if not m_cod:
            return None
        cod = m_cod.group(1).strip()

        id_unico = f"{self.prefixo_id}_{cod}"
        if id_unico in ids_vistos:
            if modalidade_nome == "ALUGUEL" and f"{id_unico}_ALUG" not in ids_vistos:
                id_unico = f"{id_unico}_ALUG"
            else:
                return None

        link = rel_link if rel_link.startswith("http") else urljoin(f"{self.site_url}/", rel_link.lstrip("/"))

        ref_el = card.select_one(".imovelcard__info__ref")
        ref_full = ref_el.get_text(" ", strip=True) if ref_el else ""
        referencia = ref_full
        tipo_raw = "Imóvel"
        if " - " in ref_full:
            referencia, tipo_raw = ref_full.rsplit(" - ", 1)
            tipo_raw = tipo_raw.strip() or "Imóvel"
            referencia = re.sub(r"^ref\s*:?\s*", "", referencia, flags=re.IGNORECASE).strip()

        loc_el = card.select_one(".imovelcard__info__local")
        bairro, cidade = _separar_localizacao_imobibrasil(
            loc_el.get_text(" ", strip=True) if loc_el else "",
            cidade_padrao=self.cidade_padrao,
        )

        valor_el = card.select_one(".imovelcard__valor__valor")
        preco = _parse_brl(valor_el.get_text(" ", strip=True) if valor_el else "")

        quartos = 0
        suites = 0
        banheiros = 0
        vagas = 0
        area_util = 0.0
        area_total = 0.0
        for feat in card.select(".imovelcard__info__feature"):
            txt = feat.get_text(" ", strip=True)
            low = txt.lower()
            if "valor m²" in low or "valor m2" in low:
                continue
            val = _parse_num(txt)
            if val <= 0:
                continue
            if "suíte" in low or "suite" in low:
                suites = max(suites, int(val))
            elif "dorm" in low or "quarto" in low:
                quartos = max(quartos, int(val))
            elif "banheiro" in low:
                banheiros = max(banheiros, int(val))
            elif "vaga" in low:
                vagas = max(vagas, int(val))
            elif "constru" in low or "útil" in low or "util" in low or "privativ" in low:
                area_util = max(area_util, val)
            elif "terreno" in low or "total" in low or "área" in low or "area" in low:
                area_total = max(area_total, val)

        titulo = str(a_img.get("title") or "").strip() if a_img else ""
        if suites == 0 and titulo:
            m_suite = _SUITE_TITLE_RE.search(titulo)
            if m_suite:
                suites = int(m_suite.group(1))

        fotos: List[str] = []
        img_el = a_img.select_one("img") if a_img else card.select_one("img")
        if img_el:
            src = str(img_el.get("src") or img_el.get("data-src") or "").strip()
            low_src = src.lower()
            if src and not src.startswith("data:") and "sem-foto" not in low_src and "sem_foto" not in low_src:
                src = src.replace("/thumb15-", "/")
                fotos.append(src)

        ids_vistos.add(id_unico)
        return normalizar_imovel({
            "id_unico": id_unico,
            "imobiliaria": self.imobiliaria_nome,
            "codigo_original": cod,
            "titulo": titulo,
            "modalidade": modalidade_nome,
            "tipo": tipo_raw,
            "preco": preco,
            "bairro": bairro,
            "cidade": cidade,
            "quartos": quartos,
            "banheiros": banheiros,
            "vagas": vagas,
            "area_util": area_util,
            "area_total": area_total if area_total > 0 else area_util,
            "link": link,
            "fotos": fotos[:MAX_FOTOS_IMOVEL],
            "extras": {
                "subtipo": tipo_raw or None,
                "suites": suites,
                "referencia": referencia or None,
            },
        })

    def _coletar_modalidade(self, slug_mod: str, modalidade_nome: str, ids_vistos: Set[str]) -> List[Dict[str, Any]]:
        logging.info("--- %s: %s (ImobiBrasil) ---", self.imobiliaria_nome, modalidade_nome)
        coletados: List[Dict[str, Any]] = []
        page = 1
        while True:
            if self.max_pages and page > self.max_pages:
                break
            html_text = self._baixar_pagina(slug_mod, page)
            if not html_text:
                break

            soup = BeautifulSoup(html_text, "html.parser")
            cards = soup.select(".imovelcard")
            if not cards:
                break

            novos = 0
            for card in cards:
                doc = self._parse_card(card, modalidade_nome, ids_vistos)
                if doc:
                    coletados.append(doc)
                    novos += 1

            if novos == 0:
                break
            page += 1

        logging.info("[%s] %s: %d imóveis capturados (%d pág(s)).", self.imobiliaria_nome, modalidade_nome, len(coletados), page - 1 if page > 1 else 0)
        return coletados

    def buscar_imoveis(self) -> List[Dict[str, Any]]:
        todos: List[Dict[str, Any]] = []
        ids_vistos: Set[str] = set()
        try:
            for slug, nome in (("venda", "VENDA"), ("locacao", "ALUGUEL")):
                todos.extend(self._coletar_modalidade(slug, nome, ids_vistos))
        finally:
            self.session.close()
        return todos
