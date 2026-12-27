import logging
import re
import time
from typing import Any, Dict, List, Optional, Set, Tuple
from urllib.parse import urljoin
import requests
from bs4 import BeautifulSoup, Tag

from backend.normalizer import MAX_FOTOS_IMOVEL, normalizar_imovel

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

_BRL_NUM_RE = re.compile(r"(\d[\d\.]*(?:,\d{1,2})?)")
_NUM_RE = re.compile(r"(\d+(?:[.,]\d+)?)")
_COD_HREF_RE = re.compile(r"/([^/?#]+)/?(?:\?.*)?$")


def _parse_brl(texto: Optional[str]) -> float:
    if not texto:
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
    bruto = m.group(1).replace(".", "").replace(",", ".") if ("," in m.group(1) and "." in m.group(1)) else m.group(1).replace(",", ".")
    try:
        return float(bruto)
    except ValueError:
        return 0.0


def _separar_localizacao_union(texto: str) -> Tuple[str, str]:
    """
    Exemplos:
      'Vila Industrial - São José dos Campos/SP' -> ('Vila Industrial', 'São José dos Campos')
      'Cidade Vista Verde, São José Dos Campos - SP' -> ('Cidade Vista Verde', 'São José Dos Campos')
    """
    limpo = re.sub(r"\s+", " ", (texto or "").strip())
    if not limpo:
        return "Não Informado", "São José dos Campos"

    # Remove sufixo '/SP' ou ' - SP'
    limpo = re.sub(r"\s*/\s*[A-Za-z]{2}\s*$", "", limpo)
    limpo = re.sub(r"\s*-\s*[A-Za-z]{2}\s*$", "", limpo)
    limpo = limpo.strip(" ,.-/")

    if " - " in limpo:
        bairro, cidade = limpo.rsplit(" - ", 1)
        return bairro.strip() or "Não Informado", cidade.strip() or "São José dos Campos"
    if "," in limpo:
        bairro, cidade = limpo.rsplit(",", 1)
        return bairro.strip() or "Não Informado", cidade.strip() or "São José dos Campos"
    return "Não Informado", limpo


class BaseUnionCrawler:
    """
    Crawler base para imobiliárias da plataforma Union / USO / Univen.
    Suporta os dois templates HTML verificados:
      - Template A: `.resultado_novo` (Angela M., Luccaza, Vista Verde, Lígia Gaioso, CM, Martins)
      - Template B: `a#destaque_card` (Hugo Imobiliária)
    Não filtra por cidade: captura todos os imóveis da imobiliária.
    """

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
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
        }
        self.session = requests.Session()
        self.session.headers.update(self.headers)

    def _baixar_pagina(self, page: int, max_tentativas: int = 3, timeout: int = 30) -> Optional[str]:
        url = f"{self.site_url}/imoveis/pagina-{page}/"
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
                    logging.error(
                        "[%s] HTTP %s inesperado em %s.",
                        self.imobiliaria_nome,
                        resp.status_code,
                        url,
                    )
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

    def _absolutizar_url(self, href: Optional[str]) -> str:
        if not href:
            return ""
        href = str(href).strip()
        if href.startswith("javascript:") or href == "#":
            return ""
        if href.startswith("http"):
            return href
        return urljoin(f"{self.site_url}/", href.lstrip("/"))

    @staticmethod
    def _extrair_codigo_href(href: str) -> str:
        sem_query = href.split("?", 1)[0].rstrip("/")
        m = _COD_HREF_RE.search(sem_query)
        return m.group(1).strip() if m else ""

    @staticmethod
    def _extrair_fotos_tags(imgs: List[Tag]) -> List[str]:
        fotos: List[str] = []
        vistos: Set[str] = set()
        for img in imgs:
            url = (img.get("src") or img.get("data-src") or "").strip()
            if not url or url.startswith("data:"):
                continue
            low = url.lower()
            if "sem-foto" in low or "sem_foto" in low or "placeholder" in low:
                continue
            if url not in vistos:
                vistos.add(url)
                fotos.append(url)
            if len(fotos) >= MAX_FOTOS_IMOVEL:
                break
        return fotos

    @staticmethod
    def _aplicar_caracteristica(texto: str, stats: Dict[str, Any]) -> None:
        t = re.sub(r"\s+", " ", (texto or "").strip()).lower()
        if not t:
            return
        val = _parse_num(t)
        if val <= 0:
            return
        if "suíte" in t or "suite" in t:
            stats["suites"] = max(stats["suites"], int(val))
        elif "dorm" in t or "quarto" in t:
            stats["quartos"] = max(stats["quartos"], int(val))
        elif "banheiro" in t or "wc" in t:
            stats["banheiros"] = max(stats["banheiros"], int(val))
        elif "vaga" in t or "garag" in t:
            stats["vagas"] = max(stats["vagas"], int(val))
        elif "m²" in t or "m2" in t or "área" in t or "area" in t or "terreno" in t or "útil" in t or "util" in t or "constru" in t:
            if "terreno" in t or "total" in t:
                stats["area_total"] = max(stats["area_total"], val)
            else:
                stats["area_util"] = max(stats["area_util"], val)

    def _emitir_docs(
        self,
        cod: str,
        tipo_raw: str,
        bairro: str,
        cidade: str,
        modalidades_precos: List[Tuple[str, float]],
        stats: Dict[str, Any],
        link: str,
        fotos: List[str],
        extras_extra: Dict[str, Any],
    ) -> List[Dict[str, Any]]:
        docs: List[Dict[str, Any]] = []
        emitidos_local: Set[str] = set()
        for modalidade, preco in modalidades_precos:
            id_unico = f"{self.prefixo_id}_{cod}"
            if id_unico in emitidos_local or (modalidade == "ALUGUEL" and len(modalidades_precos) > 1):
                id_unico = f"{id_unico}_ALUG"
            if id_unico in emitidos_local:
                continue
            emitidos_local.add(id_unico)

            extras = {
                "subtipo": tipo_raw or None,
                "suites": stats["suites"],
            }
            extras.update(extras_extra)

            area_util = stats["area_util"]
            area_total = stats["area_total"] if stats["area_total"] > 0 else area_util

            docs.append(
                normalizar_imovel({
                    "id_unico": id_unico,
                    "imobiliaria": self.imobiliaria_nome,
                    "codigo_original": cod,
                    "titulo": "",
                    "modalidade": modalidade,
                    "tipo": tipo_raw or "Imóvel",
                    "preco": preco,
                    "bairro": bairro,
                    "cidade": cidade,
                    "quartos": stats["quartos"],
                    "banheiros": stats["banheiros"],
                    "vagas": stats["vagas"],
                    "area_util": area_util,
                    "area_total": area_total,
                    "link": link,
                    "fotos": list(fotos),
                    "extras": extras,
                })
            )
        return docs

    def _parse_template_a(self, card: Tag) -> List[Dict[str, Any]]:
        href = ""
        parent = card.parent
        if isinstance(parent, Tag) and parent.name == "a" and parent.get("href"):
            href = parent.get("href", "")
        if not href:
            for sel in ("a.foto_imovel", "a.botao_ver_mais", "a.flag_ref", "a[href]"):
                a_tag = card.select_one(sel)
                if a_tag and a_tag.get("href") and not str(a_tag.get("href")).startswith("javascript:"):
                    if "favoritar" in str(a_tag.get("href")):
                        continue
                    href = str(a_tag.get("href"))
                    break

        link = self._absolutizar_url(href)

        ref_text = ""
        ref_el = card.select_one(".flag_ref span") or card.select_one(".flag_ref")
        if ref_el:
            ref_text = ref_el.get_text(" ", strip=True)
            ref_text = re.sub(r"^ref\.?\s*", "", ref_text, flags=re.IGNORECASE).strip()

        cod = ref_text or self._extrair_codigo_href(href)
        if not cod:
            return []
        cod = re.sub(r"[^A-Za-z0-9_\-]", "", cod)
        if not cod:
            return []

        tipo_el = card.select_one("h3.titulo_novo") or card.select_one(".titulo_novo")
        tipo_raw = tipo_el.get_text(" ", strip=True).title() if tipo_el else "Imóvel"

        modalidades_precos: List[Tuple[str, float]] = []
        for bloco in card.select(".valor_novo"):
            label_el = bloco.select_one("small")
            preco_el = bloco.select_one("h5") or bloco
            label_txt = (label_el.get_text(" ", strip=True).lower() if label_el else "")
            if "loca" in label_txt or "alug" in label_txt:
                mod = "ALUGUEL"
            elif "venda" in label_txt or "compra" in label_txt:
                mod = "VENDA"
            else:
                mod = "ALUGUEL" if "/alugar/" in href.lower() else "VENDA"
            preco = _parse_brl(preco_el.get_text(" ", strip=True))
            modalidades_precos.append((mod, preco))

        if not modalidades_precos:
            mod = "ALUGUEL" if "/alugar/" in href.lower() else "VENDA"
            modalidades_precos.append((mod, 0.0))

        stats = {"quartos": 0, "suites": 0, "banheiros": 0, "vagas": 0, "area_util": 0.0, "area_total": 0.0}
        for det in card.select(".icones_caracteristicas .detalhe_novo"):
            self._aplicar_caracteristica(det.get_text(" ", strip=True), stats)

        loc_el = card.select_one(".final_card span") or card.select_one(".final_card")
        bairro, cidade = _separar_localizacao_union(loc_el.get_text(" ", strip=True) if loc_el else "")

        imgs = card.select(".swiper-slide img") or card.select(".foto_imovel img")
        fotos = self._extrair_fotos_tags(imgs)

        extras_extra = {"referencia": ref_text} if ref_text else {}
        return self._emitir_docs(cod, tipo_raw, bairro, cidade, modalidades_precos, stats, link, fotos, extras_extra)

    def _parse_template_b(self, card: Tag) -> List[Dict[str, Any]]:
        href = str(card.get("href") or "").strip()
        link = self._absolutizar_url(href)
        cod = self._extrair_codigo_href(href)
        if not cod:
            return []

        tipo_el = card.select_one(".tipo-dest")
        tipo_raw = tipo_el.get_text(" ", strip=True) if tipo_el else "Imóvel"

        valor_el = card.select_one(".texto_valor")
        valor_txt = valor_el.get_text(" ", strip=True) if valor_el else ""
        valor_low = valor_txt.lower()
        if "loca" in valor_low or "alug" in valor_low or "/alugar/" in href.lower():
            mod = "ALUGUEL"
        else:
            mod = "VENDA"
        preco = _parse_brl(valor_txt)

        stats = {"quartos": 0, "suites": 0, "banheiros": 0, "vagas": 0, "area_util": 0.0, "area_total": 0.0}
        for det in card.select(".espaco_quantitativos .quant-dest"):
            self._aplicar_caracteristica(det.get_text(" ", strip=True), stats)

        loc_el = card.select_one(".local-dest")
        bairro, cidade = _separar_localizacao_union(loc_el.get_text(" ", strip=True) if loc_el else "")

        imgs = card.select("img.foto-destaque") or card.select("img")
        fotos = self._extrair_fotos_tags(imgs)

        return self._emitir_docs(cod, tipo_raw, bairro, cidade, [(mod, preco)], stats, link, fotos, {})

    def _parse_pagina(self, html_text: str) -> List[Dict[str, Any]]:
        soup = BeautifulSoup(html_text, "html.parser")
        cards_a = soup.select(".resultado_novo")
        docs: List[Dict[str, Any]] = []
        if cards_a:
            for card in cards_a:
                docs.extend(self._parse_template_a(card))
            return docs

        cards_b = soup.select('a[id="destaque_card"]')
        for card in cards_b:
            docs.extend(self._parse_template_b(card))
        return docs

    def buscar_imoveis(self) -> List[Dict[str, Any]]:
        logging.info("--- %s (Union/USO) ---", self.imobiliaria_nome)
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

                docs = self._parse_pagina(html_text)
                if not docs:
                    break

                novos = 0
                for doc in docs:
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
