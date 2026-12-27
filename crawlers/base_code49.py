import logging
import re
import time
from typing import Any, Dict, List, Optional, Set, Tuple
from urllib.parse import urljoin
import requests
from bs4 import BeautifulSoup, Tag

from backend.normalizer import CIDADES_CANONICAS, MAX_FOTOS_IMOVEL, _chave_comparacao, normalizar_imovel

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

_BRL_NUM_RE = re.compile(r"(\d[\d\.]*(?:,\d{1,2})?)")
_NUM_RE = re.compile(r"(\d+(?:[.,]\d+)?)")
_ID_ATTR_RE = re.compile(r"property-(\d+)")
_URL_ID_RE = re.compile(r"/(\d+)/imoveis/")
_SUITE_TITLE_RE = re.compile(r"(\d+)\s*su[ií]tes?", re.IGNORECASE)


def _parse_brl(texto: Optional[str]) -> float:
    if not texto or "consulta" in str(texto).lower():
        return 0.0
    m = _BRL_NUM_RE.search(str(texto))
    if not m:
        return 0.0
    try:
        return float(m.group(1).replace(".", "").replace(",", "."))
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


def _separar_localizacao_code49(texto: str, cidade_padrao: str) -> Tuple[str, str]:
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
        return bairro.strip() or "Não Informado", cidade.strip() or cidade_padrao
    if tem_uf or _chave_comparacao(limpo) in CIDADES_CANONICAS:
        return "Não Informado", limpo
    return limpo, cidade_padrao


class BaseCode49Crawler:
    """
    Crawler base para imobiliárias no CMS Code49 (`www.code49.com.br`).
    Pagina `/imobiliaria/imoveis/0/{page}` (50 ou 10 cards HTML SSR por página).
    Não filtra por cidade: captura todos os imóveis da imobiliária.
    """

    def __init__(
        self,
        site_url: str,
        imobiliaria_nome: str,
        prefixo_id: str,
        max_pages: int = 0,
        cidade_padrao: str = "São José dos Campos",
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

    def _baixar_pagina(self, page: int, max_tentativas: int = 3, timeout: int = 30) -> Optional[str]:
        url = f"{self.site_url}/imobiliaria/imoveis/0/{page}"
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
                        "[%s] HTTP %s na pág %d (tentativa %d/%d).",
                        self.imobiliaria_nome,
                        resp.status_code,
                        page,
                        tentativa,
                        max_tentativas,
                    )
                else:
                    logging.error("[%s] HTTP %s inesperado em %s.", self.imobiliaria_nome, resp.status_code, url)
                    return None
            except (requests.exceptions.Timeout, requests.exceptions.ConnectionError) as exc:
                logging.warning(
                    "[%s] %s na pág %d (tentativa %d/%d).",
                    self.imobiliaria_nome,
                    type(exc).__name__,
                    page,
                    tentativa,
                    max_tentativas,
                )
            if tentativa < max_tentativas:
                time.sleep(1.5 * tentativa)
        return None

    def _absolutizar(self, href: Optional[str]) -> str:
        if not href:
            return ""
        href = str(href).strip()
        if href.startswith("http"):
            return href
        return urljoin(f"{self.site_url}/", href.lstrip("/"))

    def _extrair_fotos(self, card: Tag) -> List[str]:
        fotos: List[str] = []
        vistos: Set[str] = set()
        for img in card.select(".c49-carousel-photo-wrap img"):
            src = str(img.get("src") or img.get("data-src") or "").strip()
            low = src.lower()
            if not src or src.startswith("data:") or "sem-foto" in low or "sem_foto" in low or "placeholder" in low:
                continue
            src = self._absolutizar(src)
            if src not in vistos:
                vistos.add(src)
                fotos.append(src)
            if len(fotos) >= MAX_FOTOS_IMOVEL:
                break
        return fotos

    def _parse_card(self, card: Tag) -> List[Dict[str, Any]]:
        a_det = card.select_one("a.c49btn-details") or card.select_one(".c49-carousel-photo-wrap a[href]")
        link = self._absolutizar(a_det.get("href") if a_det else "")

        code_el = card.select_one(".c49-property-card_code")
        referencia = code_el.get_text(" ", strip=True) if code_el else ""
        cod_ref = re.sub(r"^c[oó]d\.?\s*", "", referencia, flags=re.IGNORECASE).strip()

        cod = ""
        id_attr = str(card.get("id") or "")
        m_id = _ID_ATTR_RE.search(id_attr)
        if m_id:
            cod = m_id.group(1)
        elif link:
            m_url = _URL_ID_RE.search(link)
            if m_url:
                cod = m_url.group(1)
        if not cod and cod_ref:
            cod = re.sub(r"[^A-Za-z0-9_\-]", "", cod_ref)
        if not cod:
            return []

        titulo_el = card.select_one(".c49-property-card_title")
        titulo = titulo_el.get_text(" ", strip=True) if titulo_el else ""
        tipo_el = card.select_one(".c49-property-card_type")
        tipo_raw = tipo_el.get_text(" ", strip=True) if tipo_el else "Imóvel"
        addr_el = card.select_one(".c49-property-card_address")
        bairro, cidade = _separar_localizacao_code49(
            addr_el.get_text(" ", strip=True) if addr_el else "",
            self.cidade_padrao,
        )

        modalidades_precos: List[Tuple[str, float]] = []
        price_blocks = card.select(
            ".c49-property-card_sale-price, .c49-property-card_rent-price, .c49-property-value"
        )
        for val_box in price_blocks:
            classes = " ".join(val_box.get("class") or []).lower()
            txt = val_box.get_text(" ", strip=True)
            low = txt.lower()
            if "condom" in low or "iptu" in low or "other-prices" in classes:
                continue
            if "rent-price" in classes or "loca" in low or "alug" in low:
                mod = "ALUGUEL"
            elif "sale-price" in classes or "venda" in low or "compra" in low:
                mod = "VENDA"
            else:
                mod = "ALUGUEL" if "locacao-" in link.lower() or "aluguel-" in link.lower() else "VENDA"
            preco = _parse_brl(txt)
            modalidades_precos.append((mod, preco))

        if not modalidades_precos:
            mod = "ALUGUEL" if "locacao-" in link.lower() or "aluguel-" in link.lower() else "VENDA"
            modalidades_precos.append((mod, 0.0))

        quartos = 0
        suites = 0
        banheiros = 0
        vagas = 0
        area_util = 0.0
        area_total = 0.0
        for wrap in card.select(".c49-property-number-wrap"):
            title_attr = str(wrap.get("title") or "").lower()
            num_el = wrap.select_one(".c49-property-number")
            num_txt = num_el.get_text(" ", strip=True).lower() if num_el else ""
            val = _parse_num(num_txt)

            if "suíte" in title_attr or "suite" in title_attr:
                m_s = _SUITE_TITLE_RE.search(title_attr)
                if m_s:
                    suites = max(suites, int(m_s.group(1)))
            if val <= 0:
                continue
            if "quarto" in num_txt or "dorm" in num_txt or "bedroom" in str(wrap):
                quartos = max(quartos, int(val))
            elif "banh" in num_txt or "bathroom" in str(wrap):
                banheiros = max(banheiros, int(val))
            elif "vaga" in num_txt or "garage" in str(wrap):
                vagas = max(vagas, int(val))
            elif "m²" in num_txt or "m2" in num_txt or "area" in str(wrap):
                if "total" in title_attr or "terreno" in title_attr:
                    area_total = max(area_total, val)
                else:
                    area_util = max(area_util, val)

        fotos = self._extrair_fotos(card)
        docs: List[Dict[str, Any]] = []
        vistos_local: Set[str] = set()
        for mod, preco in modalidades_precos:
            id_unico = f"{self.prefixo_id}_{cod}"
            if id_unico in vistos_local or (mod == "ALUGUEL" and len(modalidades_precos) > 1):
                id_unico = f"{id_unico}_ALUG"
            if id_unico in vistos_local:
                continue
            vistos_local.add(id_unico)
            docs.append(
                normalizar_imovel({
                    "id_unico": id_unico,
                    "imobiliaria": self.imobiliaria_nome,
                    "codigo_original": cod_ref or cod,
                    "titulo": titulo,
                    "modalidade": mod,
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
                    "fotos": list(fotos),
                    "extras": {
                        "subtipo": tipo_raw or None,
                        "suites": suites,
                        "referencia": referencia or None,
                    },
                })
            )
        return docs

    def buscar_imoveis(self) -> List[Dict[str, Any]]:
        logging.info("--- %s (Code49) ---", self.imobiliaria_nome)
        todos: List[Dict[str, Any]] = []
        ids_vistos: Set[str] = set()
        page = 1
        try:
            while True:
                if self.max_pages and page > self.max_pages:
                    break
                html_text = self._baixar_pagina(page)
                if not html_text:
                    break
                soup = BeautifulSoup(html_text, "html.parser")
                cards = soup.select(".c49-property-card")
                if not cards:
                    break

                novos = 0
                for card in cards:
                    for doc in self._parse_card(card):
                        uid = doc.get("id_unico")
                        if uid and uid not in ids_vistos:
                            ids_vistos.add(uid)
                            todos.append(doc)
                            novos += 1

                if novos == 0:
                    break
                page += 1
        finally:
            self.session.close()

        logging.info("[%s] %d imóveis capturados (%d pág(s)).", self.imobiliaria_nome, len(todos), page - 1 if page > 1 else 0)
        return todos
