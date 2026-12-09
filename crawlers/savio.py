import html
import logging
import re
import requests
from bs4 import BeautifulSoup
from backend.normalizer import normalizar_imovel, CIDADES_CANONICAS, _chave_comparacao
from crawlers.html_utils import DEFAULT_HEADERS, extrair_preco, extrair_int

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")


class SavioCrawler:
    """
    Crawler para Sávio Corretor de Imóveis (https://www.saviocorretor.com.br/).
    """

    def __init__(self):
        self.site_url = "https://www.saviocorretor.com.br"
        self.ajax_url = f"{self.site_url}/fetch_pages.php"

    @staticmethod
    def _limpar_texto_html(texto: str) -> str:
        desescapado = html.unescape(html.unescape(texto or ""))
        sem_nbsp = re.sub(r"&nbsp;?", " ", desescapado, flags=re.IGNORECASE).replace("\xa0", " ")
        return re.sub(r"\s+", " ", sem_nbsp).strip()

    def _extrair_bairro_e_cidade(self, card):
        p_addrs = card.select("p.property-address")
        if len(p_addrs) >= 2:
            bairro = self._limpar_texto_html(p_addrs[0].get_text(" ", strip=True)) or "Não Informado"
            cidade = self._limpar_texto_html(p_addrs[1].get_text(" ", strip=True)) or "São João del Rei"
            return bairro, cidade
        if len(p_addrs) == 1:
            unico = self._limpar_texto_html(p_addrs[0].get_text(" ", strip=True))
            if _chave_comparacao(unico) in CIDADES_CANONICAS:
                return "Não Informado", unico
            return (unico or "Não Informado"), "São João del Rei"
        return "Não Informado", "São João del Rei"

    def _padronizar_card(self, card):
        a_img = card.select_one("a.property-img")
        link = a_img.get("href", "") if a_img else ""

        status_el = card.select_one(".property-tag.status")
        cod = str(extrair_int(status_el.get_text(" ", strip=True) if status_el else "") or extrair_int(link))
        if not cod or cod == "0":
            return None

        price_el = card.select_one(".property-price")
        preco = extrair_preco(price_el.get_text(" ", strip=True) if price_el else "")

        img_el = card.select_one("a.property-img img")
        foto = img_el.get("src", "") if img_el else ""

        tipo_el = card.select_one(".property-title h4")
        tipo = tipo_el.get_text(" ", strip=True) if tipo_el else "Imóvel"

        bairro, cidade = self._extrair_bairro_e_cidade(card)

        footer_el = card.select_one(".property-footer")
        mod_txt = (footer_el.get_text(" ", strip=True) if footer_el else "VENDA").upper()
        modalidade = "ALUGUEL" if "ALUG" in mod_txt else "VENDA"

        titulo_loc = bairro if bairro != "Não Informado" else cidade
        return normalizar_imovel({
            "id_unico": f"Savio_{cod}",
            "imobiliaria": "Sávio Corretor",
            "codigo_original": cod,
            "titulo": f"{tipo} em {titulo_loc}",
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
            "link": link or f"{self.site_url}/imovel/{cod}/1",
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
                logging.exception("Erro ao padronizar card Sávio Corretor")
        return novos

    def buscar_imoveis(self):
        imoveis = []
        vistos = set()
        logging.info("--- Sávio Corretor: Coletando imóveis ---")
        for page in range(1, 30):
            try:
                resp = requests.post(
                    self.ajax_url,
                    data={"page": page},
                    headers=DEFAULT_HEADERS,
                    timeout=20,
                )
                if resp.status_code != 200 or not resp.text.strip():
                    break
                soup = BeautifulSoup(resp.text, "html.parser")
                cards = soup.select("div.property")
                if not cards:
                    break
                if self._processar_cards(cards, vistos, imoveis) == 0:
                    break
            except Exception:
                logging.exception(f"Erro Sávio Corretor página {page}")
                break
        return imoveis


if __name__ == "__main__":
    c = SavioCrawler()
    res = c.buscar_imoveis()
    print(f"Total Sávio Corretor: {len(res)}")

