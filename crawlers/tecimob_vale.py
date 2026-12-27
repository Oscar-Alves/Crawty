import logging
import re
import time
from typing import Any, Dict, List, Optional, Set
from urllib.parse import urljoin
import requests
from bs4 import BeautifulSoup, Tag

from backend.normalizer import MAX_FOTOS_IMOVEL, normalizar_imovel

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

_BRL_NUM_RE = re.compile(r"(\d[\d\.]*(?:,\d{1,2})?)")
_NUM_RE = re.compile(r"(\d+(?:[.,]\d+)?)")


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


class BaseTecimobCrawler:
    """
    Crawler base para imobiliárias na plataforma Tecimob / Apresenta.me
    (Gil Imob, Lisura Imóveis, Duabelas Imobiliária).
    Captura as rotas `/imoveis/venda` e `/imoveis/aluguel` (parando quando não houver novos IDs).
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

    def _baixar_pagina(self, rota: str, page: int, max_tentativas: int = 3) -> Optional[str]:
        url = f"{self.site_url}{rota}" if page == 1 else f"{self.site_url}{rota}?pagina={page}"
        for tentativa in range(1, max_tentativas + 1):
            try:
                time.sleep(0.15)
                resp = self.session.get(url, timeout=30)
                if resp.status_code == 200:
                    return resp.text
                if resp.status_code == 404:
                    return None
                if resp.status_code == 429 or resp.status_code >= 500:
                    logging.warning("[%s] HTTP %s em %s (tentativa %d/%d).", self.imobiliaria_nome, resp.status_code, url, tentativa, max_tentativas)
                else:
                    return None
            except (requests.exceptions.Timeout, requests.exceptions.ConnectionError) as exc:
                logging.warning("[%s] %s em %s (tentativa %d/%d).", self.imobiliaria_nome, type(exc).__name__, url, tentativa, max_tentativas)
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
        for img in card.select("img"):
            src = str(img.get("src") or img.get("data-src") or img.get("data-original") or "").strip()
            low = src.lower()
            if not src or src.startswith("data:") or "sem-foto" in low or "sem_foto" in low or "placeholder" in low:
                continue
            if src not in vistos:
                vistos.add(src)
                fotos.append(src)
            if len(fotos) >= MAX_FOTOS_IMOVEL:
                break
        return fotos

    def _parse_card(self, card: Tag, modalidade_nome: str, ids_vistos: Set[str]) -> Optional[Dict[str, Any]]:
        id_el = card.select_one(".ImovelId .id")
        ref_el = card.select_one(".ImovelId .reference")
        cod = id_el.get_text(strip=True) if id_el else ""
        ref = ref_el.get_text(strip=True).strip("()") if ref_el else ""
        if not cod and ref:
            cod = re.sub(r"[^A-Za-z0-9_\-]", "", ref)
        if not cod:
            return None

        id_unico = f"{self.prefixo_id}_{cod}"
        if id_unico in ids_vistos:
            if modalidade_nome == "ALUGUEL" and f"{id_unico}_ALUG" not in ids_vistos:
                id_unico = f"{id_unico}_ALUG"
            else:
                return None
        ids_vistos.add(id_unico)

        a_title = card.select_one("a.Title")
        titulo = a_title.get_text(" ", strip=True) if a_title else ""
        link = self._absolutizar(a_title.get("href") if a_title else "")

        sub_el = card.select_one(".Categoria .SubCategoria")
        cat_el = card.select_one(".Categoria .Categoria")
        tipo_raw = (sub_el.get_text(" ", strip=True) if sub_el else "") or (cat_el.get_text(" ", strip=True) if cat_el else "Imóvel")

        val_el = card.select_one(".ImovelValor.ValorDestaque .Valor .value") or card.select_one(".ImovelValor .Valor .value") or card.select_one(".ImovelValor .value")
        preco = _parse_brl(val_el.get_text(" ", strip=True) if val_el else "")

        bairro_el = card.select_one(".Endereco .Bairro")
        cidade_el = card.select_one(".Endereco .cidade")
        estado_el = card.select_one(".Endereco .Estado")
        bairro = bairro_el.get_text(" ", strip=True) if bairro_el else "Não Informado"
        cidade = cidade_el.get_text(" ", strip=True) if cidade_el else self.cidade_padrao
        estado_raw = estado_el.get_text(" ", strip=True) if estado_el else None

        quartos = 0
        suites = 0
        banheiros = 0
        vagas = 0
        area_util = 0.0
        area_total = 0.0
        for item in card.select(".Resumo .ResumoItem"):
            classes = " ".join(item.get("class") or []).upper()
            txt = item.get_text(" ", strip=True).lower()
            val = _parse_num(txt)
            if val <= 0:
                continue
            if "SUITE" in classes or "suíte" in txt or "suite" in txt:
                suites = max(suites, int(val))
            elif "BEDROOM" in classes or "dorm" in txt or "quarto" in txt:
                quartos = max(quartos, int(val))
            elif "BATHROOM" in classes or "banh" in txt:
                banheiros = max(banheiros, int(val))
            elif "GARAGE" in classes or "vaga" in txt:
                vagas = max(vagas, int(val))
            elif "útil" in txt or "util" in txt or "privativ" in txt:
                area_util = max(area_util, val)
            elif "total" in txt or "terreno" in txt or "m²" in txt or "m2" in txt:
                area_total = max(area_total, val)

        fotos = self._extrair_fotos(card)
        return normalizar_imovel({
            "id_unico": id_unico,
            "imobiliaria": self.imobiliaria_nome,
            "codigo_original": ref or cod,
            "titulo": titulo,
            "modalidade": modalidade_nome,
            "tipo": tipo_raw,
            "preco": preco,
            "bairro": bairro,
            "cidade": cidade,
            "estado": estado_raw,
            "quartos": quartos,
            "banheiros": banheiros,
            "vagas": vagas,
            "area_util": area_util,
            "area_total": area_total if area_total > 0 else area_util,
            "link": link,
            "fotos": fotos,
            "extras": {
                "subtipo": tipo_raw or None,
                "suites": suites,
                "referencia": ref or None,
                "estado": estado_raw,
            },
        })

    def _coletar_rota(self, rota: str, modalidade_nome: str, ids_vistos: Set[str]) -> List[Dict[str, Any]]:
        logging.info("--- %s: %s (Tecimob) ---", self.imobiliaria_nome, modalidade_nome)
        coletados: List[Dict[str, Any]] = []
        page = 1
        while True:
            if self.max_pages and page > self.max_pages:
                break
            html_text = self._baixar_pagina(rota, page)
            if not html_text:
                break
            soup = BeautifulSoup(html_text, "html.parser")
            cards = soup.select(".LI_ImovelInner")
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
            for rota, mod in (("/imoveis/venda", "VENDA"), ("/imoveis/aluguel", "ALUGUEL")):
                todos.extend(self._coletar_rota(rota, mod, ids_vistos))
        finally:
            self.session.close()
        return todos


class GilImobCrawler(BaseTecimobCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.gilimob.com.br",
            imobiliaria_nome="Gil Imob",
            prefixo_id="GilImob",
            max_pages=max_pages,
            cidade_padrao="Jacareí",
        )


class LisuraCrawler(BaseTecimobCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.lisuraimoveis.com",
            imobiliaria_nome="Lisura Imóveis",
            prefixo_id="Lisura",
            max_pages=max_pages,
            cidade_padrao="Jacareí",
        )


class DuabelasCrawler(BaseTecimobCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.duabelas.com.br",
            imobiliaria_nome="Duabelas Imobiliária",
            prefixo_id="Duabelas",
            max_pages=max_pages,
            cidade_padrao="São José dos Campos",
        )
