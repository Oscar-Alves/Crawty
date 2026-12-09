import logging
import re
import requests
from bs4 import BeautifulSoup
from backend.normalizer import normalizar_imovel
from crawlers.html_utils import DEFAULT_HEADERS, extrair_preco, extrair_int

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")

FILTRO_PADRAO_BUSCA = "codigo=&imovel_para=&valor_de=&valor_ate="


class TrindadeCrawler:
    """
    Crawler para Imobiliária Trindade (https://imobiliariatrindadesjdr.com.br/imoveis).
    """

    def __init__(self):
        self.site_url = "https://imobiliariatrindadesjdr.com.br"
        self.list_url = f"{self.site_url}/imoveis"
        self.ajax_url = f"{self.site_url}/fetch_pages.php"

    @staticmethod
    def _extrair_codigo(card, href: str) -> str:
        cod_el = card.select_one(".property_text span.text-primary")
        if cod_el:
            cod_num = extrair_int(cod_el.get_text(" ", strip=True))
            if cod_num:
                return str(cod_num)
        match = re.search(r"/imovel/(\d+)", href or "")
        if match:
            return match.group(1)
        cod_fallback = extrair_int(href) or extrair_int(card.get_text(" ", strip=True))
        return str(cod_fallback) if cod_fallback else ""

    @staticmethod
    def _extrair_tipo_e_modalidade(titulo_link: str):
        texto = (titulo_link or "").strip()
        lower = texto.lower()
        modalidade = "ALUGUEL" if ("alug" in lower or "loca" in lower) else "VENDA"
        tipo = re.sub(r"^(aluguel|venda|loca[çc][ãa]o)\s+", "", texto, flags=re.IGNORECASE).strip()
        return (tipo or "Imóvel"), modalidade

    @staticmethod
    def _extrair_bairro_e_cidade(card):
        loc_span = card.select_one(".property_text span.my-3")
        if not loc_span:
            return "Não Informado", "São João del Rei"

        clone = BeautifulSoup(str(loc_span), "html.parser")
        b_el = clone.find("b")
        bairro = ""
        if b_el:
            bairro = b_el.get_text(" ", strip=True)
            b_el.decompose()

        cidade = clone.get_text(" ", strip=True)
        return (bairro or "Não Informado"), (cidade or "São João del Rei")

    def _padronizar_card(self, card):
        a_titulo = card.select_one(".property_text h6 a[href]") or card.select_one("a[href*='/imovel/']") or card.find("a", href=True)
        href = a_titulo.get("href", "") if a_titulo else ""
        cod = self._extrair_codigo(card, href)
        if not cod or cod == "0":
            return None

        img_el = card.find("img")
        foto = img_el.get("src", "") if img_el else ""
        if foto.startswith("/"):
            foto = f"{self.site_url}{foto}"

        preco_el = card.select_one(".price-on")
        preco = extrair_preco(preco_el.get_text(" ", strip=True) if preco_el else card.get_text(" ", strip=True))
        link = f"{self.site_url}{href}" if href.startswith("/") else (href or f"{self.site_url}/imovel/{cod}")

        titulo_link = a_titulo.get_text(" ", strip=True) if a_titulo else ""
        tipo, modalidade = self._extrair_tipo_e_modalidade(titulo_link)
        bairro, cidade = self._extrair_bairro_e_cidade(card)
        titulo = f"{tipo} em {bairro}" if bairro and bairro != "Não Informado" else (titulo_link or f"{tipo} {cod}")

        return normalizar_imovel({
            "id_unico": f"Trindade_{cod}",
            "imobiliaria": "Imobiliária Trindade",
            "codigo_original": cod,
            "titulo": titulo,
            "modalidade": modalidade,
            "tipo": tipo,
            "preco": preco,
            "bairro": bairro,
            "cidade": cidade,
            "quartos": 0,
            "banheiros": 0,
            "vagas": 0,
            "area_util": 0.0,
            "area_total": 0.0,
            "link": link,
            "fotos": [foto] if foto else [],
            "extras": {}
        })

    def _processar_cards(self, cards, vistos: set, destino: list) -> int:
        novos = 0
        for card in cards:
            try:
                item = self._padronizar_card(card)
                if item and item["id_unico"] not in vistos:
                    vistos.add(item["id_unico"])
                    destino.append(item)
                    novos += 1
            except Exception:
                logging.exception("Erro ao padronizar card Imobiliária Trindade")
        return novos

    @staticmethod
    def _extrair_max_paginas(soup: BeautifulSoup) -> int:
        paginas = []
        for a in soup.select(".pagination a[data-page]"):
            val = extrair_int(a.get("data-page"))
            if val > 0:
                paginas.append(val)
        return max(paginas) if paginas else 1

    def buscar_imoveis(self):
        imoveis = []
        vistos = set()
        logging.info("--- Imobiliária Trindade: Coletando imóveis ---")

        headers_ajax = {
            **DEFAULT_HEADERS,
            "X-Requested-With": "XMLHttpRequest",
            "Referer": self.list_url,
            "Origin": self.site_url,
        }

        session = requests.Session()
        session.headers.update(DEFAULT_HEADERS)
        try:
            session.get(self.list_url, timeout=20)
            max_pages = 1
            page = 1

            while page <= max_pages:
                payload = (
                    {"FiltroBusca": FILTRO_PADRAO_BUSCA, "PrimeiraBusca": "S"}
                    if page == 1
                    else {"page": page, "FiltroBusca": FILTRO_PADRAO_BUSCA}
                )
                resp = session.post(self.ajax_url, data=payload, headers=headers_ajax, timeout=20)
                if resp.status_code != 200 or not resp.text.strip():
                    break

                soup = BeautifulSoup(resp.text, "html.parser")
                if page == 1:
                    max_pages = max(1, min(self._extrair_max_paginas(soup), 50))

                cards = soup.select("div.property-block")
                if not cards:
                    break
                if self._processar_cards(cards, vistos, imoveis) == 0:
                    break
                page += 1
        except Exception:
            logging.exception("Erro ao buscar Imobiliária Trindade")
        finally:
            session.close()

        return imoveis


if __name__ == "__main__":
    c = TrindadeCrawler()
    res = c.buscar_imoveis()
    print(f"Total Imobiliária Trindade: {len(res)}")

