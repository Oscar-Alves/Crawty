import json
import logging
import re
import requests
from bs4 import BeautifulSoup
from backend.normalizer import normalizar_imovel
from crawlers.html_utils import DEFAULT_HEADERS, extrair_preco, extrair_float, extrair_int

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")


class MarceloCrawler:
    """
    Crawler para Marcelo Corretor de Imóveis (https://marcelocorretordeimoveis.com/).
    """

    def __init__(self):
        self.site_url = "https://marcelocorretordeimoveis.com"
        self.ajax_url = f"{self.site_url}/wp-admin/admin-ajax.php"

    def _flatten_dict(self, d, parent_key=""):
        items = []
        if isinstance(d, dict):
            for k, v in d.items():
                new_key = f"{parent_key}[{k}]" if parent_key else k
                items.extend(self._flatten_dict(v, new_key))
        elif isinstance(d, list):
            for i, v in enumerate(d):
                items.extend(self._flatten_dict(v, f"{parent_key}[{i}]"))
        else:
            items.append((parent_key, "" if d is None else str(d)))
        return items

    TIPOS_CONHECIDOS = {
        "casa", "apartamento", "lote", "terreno", "sitio", "chacara", "fazenda",
        "comercial", "galpao", "loja", "sala", "ponto comercial", "kitnet",
        "predio", "cobertura", "chale", "rural", "imovel",
    }

    @staticmethod
    def _normalizar_chave_simples(texto: str) -> str:
        import unicodedata
        nfkd = unicodedata.normalize("NFKD", texto or "")
        return "".join(c for c in nfkd if not unicodedata.combining(c)).lower().strip()

    def _extrair_taxonomias(self, terms: list):
        filtrados = [t.strip() for t in terms if t and t.strip()]
        if filtrados and len(filtrados[-1]) == 2 and filtrados[-1].isalpha():
            filtrados = filtrados[:-1]
        if filtrados and self._normalizar_chave_simples(filtrados[0]) in {"venda", "aluguel", "locacao"}:
            filtrados = filtrados[1:]

        tipo = "Imóvel"
        if filtrados and self._normalizar_chave_simples(filtrados[0]) in self.TIPOS_CONHECIDOS:
            tipo = filtrados[0]
            filtrados = filtrados[1:]

        if len(filtrados) >= 2:
            bairro, cidade = filtrados[-2], filtrados[-1]
        elif len(filtrados) == 1:
            bairro, cidade = "Não Informado", filtrados[0]
        else:
            bairro, cidade = "Não Informado", "São João del Rei"
        return tipo, bairro, cidade

    def _extrair_campos_texto(self, card, tokens: list):
        dados = {"cod": "", "titulo": "", "preco": 0.0, "nums": []}
        for idx, tok in enumerate(tokens):
            if tok.lower().startswith("ref") and idx + 1 < len(tokens):
                dados["cod"] = str(extrair_int(tokens[idx + 1]))
            elif "R$" in tok:
                dados["preco"] = extrair_preco(tok)
            elif re.fullmatch(r"\d+(?:[.,]\d+)?", tok) and tok != dados["cod"]:
                dados["nums"].append(tok)

        for field in card.select(".jet-listing-dynamic-field__content"):
            txt = field.get_text(" ", strip=True)
            if not txt:
                continue
            low = txt.lower()
            if low.startswith("ref") or "r$" in low or low.startswith(("compre por", "alugue por")):
                continue
            if re.fullmatch(r"\d+(?:[.,]\d+)?", txt):
                continue
            dados["titulo"] = txt
            break

        return dados

    @staticmethod
    def _determinar_area(nums: list) -> float:
        if len(nums) == 1:
            return extrair_float(nums[0])
        if len(nums) >= 4:
            return extrair_float(nums[-1])
        return 0.0

    def _padronizar_card(self, card, modalidade: str):
        for s in card.find_all("style"):
            s.decompose()

        post_id = str(card.get("data-post-id") or "").strip()
        a_el = card.find("a", href=True)
        link = a_el.get("href", "") if a_el else ""
        img_el = card.find("img")
        foto = img_el.get("src", "") if img_el else ""

        terms = [t.get_text(strip=True) for t in card.select(".jet-listing-dynamic-terms__link")]
        tipo, bairro, cidade = self._extrair_taxonomias(terms)

        tokens = [t.strip() for t in card.get_text("|", strip=True).split("|") if t.strip()]
        dados = self._extrair_campos_texto(card, tokens)
        cod = dados["cod"] or post_id
        if not cod:
            return None

        nums = dados["nums"]
        area = self._determinar_area(nums)
        quartos = extrair_int(nums[0]) if len(nums) >= 2 else 0
        banheiros = extrair_int(nums[1]) if len(nums) >= 2 else 0
        vagas = extrair_int(nums[2]) if len(nums) >= 3 else 0

        titulo_padrao = f"{tipo} em {bairro}" if bairro != "Não Informado" else f"{tipo} em {cidade}"
        return normalizar_imovel({
            "id_unico": f"Marcelo_{cod}",
            "imobiliaria": "Marcelo Corretor",
            "codigo_original": cod,
            "titulo": dados["titulo"] or titulo_padrao,
            "modalidade": modalidade,
            "tipo": tipo,
            "preco": dados["preco"],
            "bairro": bairro,
            "cidade": cidade,
            "quartos": quartos,
            "banheiros": banheiros,
            "vagas": vagas,
            "area_util": area,
            "area_total": area,
            "link": link,
            "fotos": [foto] if foto else [],
            "extras": {}
        })

    def _processar_soup(self, soup, modalidade: str, vistos: set, destino: list) -> int:
        novos = 0
        for card in soup.select(".jet-listing-grid__item"):
            try:
                item = self._padronizar_card(card, modalidade)
                if item and item["id_unico"] not in vistos:
                    vistos.add(item["id_unico"])
                    destino.append(item)
                    novos += 1
            except Exception:
                logging.exception("Erro ao padronizar card Marcelo Corretor")
        return novos

    def _coletar_modalidade(self, slug_path: str, modalidade: str, vistos: set):
        coletados = []
        logging.info(f"--- Marcelo Corretor: {modalidade} ---")
        try:
            resp = requests.get(f"{self.site_url}/{slug_path}/", headers=DEFAULT_HEADERS, timeout=20)
            if resp.status_code != 200:
                return coletados
            if 'window.location.href="/lander"' in resp.text or "window.location.href='/lander'" in resp.text:
                msg = "Domínio marcelocorretordeimoveis.com fora do ar / estacionado (/lander)"
                logging.error(msg)
                raise RuntimeError(msg)
            soup = BeautifulSoup(resp.text, "html.parser")
            self._processar_soup(soup, modalidade, vistos, coletados)

            script = soup.find("script", id="jet-smart-filters-js-extra")
            if not script or not script.string:
                return coletados
            match = re.search(r"\{.*\}", script.string, re.DOTALL)
            if not match:
                return coletados
            jsf = json.loads(match.group(0))
            query = jsf["queries"]["jet-engine"]["result"]
            settings = jsf["settings"]["jet-engine"]["result"]
            max_pages = int((jsf.get("props", {}).get("jet-engine", {}).get("result", {}).get("max_num_pages")) or 1)

            for page in range(2, max_pages + 1):
                payload = {
                    "action": "jet_smart_filters",
                    "provider": "jet-engine/result",
                    "paged": page,
                    "query": query,
                    "settings": settings,
                }
                r_ajax = requests.post(self.ajax_url, data=self._flatten_dict(payload), headers=DEFAULT_HEADERS, timeout=20)
                if r_ajax.status_code != 200:
                    break
                content_html = r_ajax.json().get("content") or ""
                if self._processar_soup(BeautifulSoup(content_html, "html.parser"), modalidade, vistos, coletados) == 0:
                    break
        except RuntimeError:
            raise
        except Exception:
            logging.exception(f"Erro Marcelo Corretor {modalidade}")
        return coletados

    def buscar_imoveis(self):
        todos = []
        vistos = set()
        todos.extend(self._coletar_modalidade("comprar", "VENDA", vistos))
        todos.extend(self._coletar_modalidade("alugar", "ALUGUEL", vistos))
        return todos


if __name__ == "__main__":
    c = MarceloCrawler()
    res = c.buscar_imoveis()
    print(f"Total Marcelo Corretor: {len(res)}")

