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
_COD_URL_RE = re.compile(r"/(\d+)/?$")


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


def _separar_localizacao_polen(texto: str, cidade_padrao: str = "Jacareí") -> Tuple[str, str]:
    limpo = re.sub(r"\s+", " ", (texto or "").strip())
    if not limpo:
        return "Não Informado", cidade_padrao
    tem_uf = bool(re.search(r"\s*(?:/|-)\s*[A-Za-z]{2}\s*$", limpo))
    limpo = re.sub(r"\s*/\s*[A-Za-z]{2}\s*$", "", limpo)
    limpo = re.sub(r"\s*-\s*[A-Za-z]{2}\s*$", "", limpo)
    limpo = limpo.strip(" ,.-/")
    if "," in limpo:
        bairro, cidade = limpo.rsplit(",", 1)
        return bairro.strip() or "Não Informado", cidade.strip() or cidade_padrao
    if tem_uf or _chave_comparacao(limpo) in CIDADES_CANONICAS:
        return "Não Informado", limpo
    return limpo, cidade_padrao


class PolenCrawler:
    """
    Crawler para Pólen Imobiliária (https://www.polenimobiliaria.com.br — VivaListo).
    Rotas: `/imoveis-a-venda-para-comprar?pagina={p}` e `/imoveis-para-alugar-para-locacao?pagina={p}`.
    Não filtra por cidade: captura todos os imóveis da imobiliária.
    """

    SITE_URL = "https://www.polenimobiliaria.com.br"
    IMOBILIARIA_NOME = "Pólen Imobiliária"
    PREFIXO_ID = "Polen"

    def __init__(self, max_pages: int = 0):
        self.max_pages = max_pages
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

    def _baixar_pagina(self, rota: str, page: int, max_tentativas: int = 3) -> Optional[str]:
        url = f"{self.SITE_URL}{rota}?pagina={page}"
        for tentativa in range(1, max_tentativas + 1):
            try:
                time.sleep(0.15)
                resp = self.session.get(url, timeout=30)
                if resp.status_code == 200:
                    return resp.text
                if resp.status_code == 404:
                    return None
                if resp.status_code == 429 or resp.status_code >= 500:
                    logging.warning("[%s] HTTP %s em %s (tentativa %d/%d).", self.IMOBILIARIA_NOME, resp.status_code, url, tentativa, max_tentativas)
                else:
                    return None
            except (requests.exceptions.Timeout, requests.exceptions.ConnectionError) as exc:
                logging.warning("[%s] %s em %s (tentativa %d/%d).", self.IMOBILIARIA_NOME, type(exc).__name__, url, tentativa, max_tentativas)
            if tentativa < max_tentativas:
                time.sleep(1.5 * tentativa)
        return None

    def _parse_card(self, card: Tag, modalidade_nome: str, ids_vistos: Set[str]) -> Optional[Dict[str, Any]]:
        href = str(card.get("href") or "").strip()
        if not href:
            return None
        link = href if href.startswith("http") else urljoin(f"{self.SITE_URL}/", href.lstrip("/"))
        m_cod = _COD_URL_RE.search(link.split("?", 1)[0])
        if not m_cod:
            return None
        cod = m_cod.group(1)

        id_unico = f"{self.PREFIXO_ID}_{cod}"
        if id_unico in ids_vistos:
            if modalidade_nome == "ALUGUEL" and f"{id_unico}_ALUG" not in ids_vistos:
                id_unico = f"{id_unico}_ALUG"
            else:
                return None
        ids_vistos.add(id_unico)

        titulo_el = card.select_one(".card-title")
        titulo = (titulo_el.get_text(" ", strip=True) if titulo_el else str(card.get("title") or "")).strip()
        titulo = re.sub(r"^Ver imóvel:\s*", "", titulo, flags=re.IGNORECASE).strip()

        preco_el = card.select_one(".card-price")
        preco = _parse_brl(preco_el.get_text(" ", strip=True) if preco_el else "")

        loc_el = card.select_one(".card-location")
        bairro, cidade = _separar_localizacao_polen(loc_el.get_text(" ", strip=True) if loc_el else "")

        tipo_raw = titulo.split("-", 1)[0].strip() if "-" in titulo else "Imóvel"

        quartos = 0
        suites = 0
        banheiros = 0
        vagas = 0
        area = 0.0
        for sp in card.select(".specs span"):
            txt = f"{sp.get_text(' ', strip=True)} {sp.get('title') or ''}".lower()
            val = _parse_num(txt)
            if val <= 0:
                continue
            if "suíte" in txt or "suite" in txt:
                suites = max(suites, int(val))
            elif "quarto" in txt or "dorm" in txt:
                quartos = max(quartos, int(val))
            elif "banheiro" in txt or "wc" in txt:
                banheiros = max(banheiros, int(val))
            elif "vaga" in txt or "garag" in txt:
                vagas = max(vagas, int(val))
            elif "m²" in txt or "m2" in txt:
                area = max(area, val)

        fotos: List[str] = []
        img = card.select_one(".card-media img") or card.select_one("img")
        if img:
            src = str(img.get("src") or img.get("data-src") or "").strip()
            low = src.lower()
            if src and not src.startswith("data:") and "sem-foto" not in low and "sem_foto" not in low and "placeholder" not in low:
                fotos.append(src)

        return normalizar_imovel({
            "id_unico": id_unico,
            "imobiliaria": self.IMOBILIARIA_NOME,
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
            "area_util": area,
            "area_total": area,
            "link": link,
            "fotos": fotos[:MAX_FOTOS_IMOVEL],
            "extras": {
                "subtipo": tipo_raw if tipo_raw != "Imóvel" else None,
                "suites": suites,
            },
        })

    def _coletar_rota(self, rota: str, modalidade_nome: str, ids_vistos: Set[str]) -> List[Dict[str, Any]]:
        logging.info("--- %s: %s (VivaListo) ---", self.IMOBILIARIA_NOME, modalidade_nome)
        coletados: List[Dict[str, Any]] = []
        page = 1
        while True:
            if self.max_pages and page > self.max_pages:
                break
            html_text = self._baixar_pagina(rota, page)
            if not html_text:
                break
            soup = BeautifulSoup(html_text, "html.parser")
            cards = soup.select("a.card[href*='/imovel/']")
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

        logging.info("[%s] %s: %d imóveis capturados (%d pág(s)).", self.IMOBILIARIA_NOME, modalidade_nome, len(coletados), page - 1 if page > 1 else 0)
        return coletados

    def buscar_imoveis(self) -> List[Dict[str, Any]]:
        todos: List[Dict[str, Any]] = []
        ids_vistos: Set[str] = set()
        try:
            for rota, mod in (
                ("/imoveis-a-venda-para-comprar", "VENDA"),
                ("/imoveis-para-alugar-para-locacao", "ALUGUEL"),
            ):
                todos.extend(self._coletar_rota(rota, mod, ids_vistos))
        finally:
            self.session.close()
        return todos
