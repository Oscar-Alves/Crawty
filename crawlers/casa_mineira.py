import json
import logging
import time
import requests
from backend.normalizer import normalizar_imovel
from crawlers.html_utils import DEFAULT_HEADERS, extrair_float, extrair_int

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")

CASA_MINEIRA_HEADERS = {
    **DEFAULT_HEADERS,
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
    "Referer": "https://www.casamineira.com.br/",
    "Upgrade-Insecure-Requests": "1",
}


class CasaMineiraCrawler:
    """
    Crawler para Casa Mineira em São João del Rei (https://www.casamineira.com.br/imoveis/sao-joao-del-rei_mg).
    """

    def __init__(self):
        self.site_url = "https://www.casamineira.com.br"
        self.list_url = f"{self.site_url}/imoveis/sao-joao-del-rei_mg"

    def _extrair_preco_e_modalidade(self, post: dict):
        ops = post.get("priceOperationTypes") or []
        if not ops:
            return 0.0, "VENDA"
        op = ops[0]
        op_name = ((op.get("operationType") or {}).get("name") or "Venda").upper()
        modalidade = "ALUGUEL" if "ALUG" in op_name or "LOCA" in op_name else "VENDA"
        prices = op.get("prices") or []
        preco = float(prices[0].get("amount") or 0.0) if prices else 0.0
        return preco, modalidade

    def _atribuir_feature(self, specs: dict, label: str, val):
        if "total" in label:
            specs["area_total"] = extrair_float(val)
        elif "útil" in label or "util" in label:
            specs["area_util"] = extrair_float(val)
        elif "quarto" in label or "dorm" in label:
            specs["quartos"] = extrair_int(val)
        elif "banheiro" in label:
            specs["banheiros"] = extrair_int(val)
        elif "vaga" in label or "garag" in label:
            specs["vagas"] = extrair_int(val)
        elif "suíte" in label or "suite" in label:
            specs["suites"] = extrair_int(val)

    def _extrair_features(self, post: dict):
        feats = post.get("mainFeatures") or {}
        specs = {"area_total": 0.0, "area_util": 0.0, "quartos": 0, "banheiros": 0, "vagas": 0, "suites": 0}
        for f in feats.values():
            label = (f.get("label") or "").lower()
            self._atribuir_feature(specs, label, f.get("value"))
        if not specs["area_util"]:
            specs["area_util"] = specs["area_total"]
        if not specs["area_total"]:
            specs["area_total"] = specs["area_util"]
        return specs

    def _extrair_fotos(self, post: dict):
        pics = (post.get("visiblePictures") or {}).get("pictures") or []
        fotos = []
        for p in pics:
            url = p.get("url730x532") or p.get("url360x266") or p.get("url")
            if url:
                fotos.append(url)
        return fotos

    @staticmethod
    def _extrair_bairro_e_cidade(loc: dict):
        bairro = ""
        cidade = ""
        node = (loc or {}).get("location")
        visitados = set()
        while isinstance(node, dict) and id(node) not in visitados:
            visitados.add(id(node))
            label = (node.get("label") or "").upper()
            nome = (node.get("name") or "").strip()
            if label == "ZONA" and not bairro:
                bairro = nome
            elif label == "CIUDAD" and not cidade:
                cidade = nome
            node = node.get("parent")
        return (bairro or "Não Informado"), (cidade or "São João del Rei")

    def _padronizar_post(self, post: dict):
        cod = str(post.get("postingId") or post.get("postingCode") or "").strip()
        if not cod:
            return None

        preco, modalidade = self._extrair_preco_e_modalidade(post)
        specs = self._extrair_features(post)

        gen_title = post.get("generatedTitle") or ""
        tipo = gen_title.split("·")[0].strip() if "·" in gen_title else "Imóvel"
        titulo = post.get("title") or gen_title or f"{tipo} {cod}"

        loc = post.get("postingLocation") or {}
        bairro, cidade = self._extrair_bairro_e_cidade(loc)
        url_rel = post.get("url") or ""
        link = f"{self.site_url}{url_rel}" if url_rel.startswith("/") else url_rel

        return normalizar_imovel({
            "id_unico": f"CasaMineira_{cod}",
            "imobiliaria": "Casa Mineira",
            "codigo_original": cod,
            "titulo": titulo,
            "modalidade": modalidade,
            "tipo": tipo,
            "preco": preco,
            "bairro": bairro,
            "cidade": cidade,
            "quartos": specs["quartos"],
            "banheiros": specs["banheiros"],
            "vagas": specs["vagas"],
            "area_util": specs["area_util"],
            "area_total": specs["area_total"],
            "link": link,
            "fotos": self._extrair_fotos(post),
            "extras": {"suites": specs["suites"]}
        })

    def _extrair_preloaded_state(self, html: str) -> dict:
        marcador = "window.__PRELOADED_STATE__"
        if marcador not in html:
            return {}
        idx = html.find(marcador)
        brace_idx = html.find("{", idx)
        if brace_idx == -1:
            return {}
        try:
            state, _ = json.JSONDecoder().raw_decode(html[brace_idx:])
            return state if isinstance(state, dict) else {}
        except Exception:
            return {}

    def _buscar_pagina(self, session: requests.Session, url: str) -> requests.Response:
        ultima_exc = None
        for tentativa in range(1, 3):
            try:
                resp = session.get(url, headers=CASA_MINEIRA_HEADERS, timeout=25)
                if resp.status_code == 200 or resp.status_code < 500:
                    return resp
                logging.warning(f"Casa Mineira retornou HTTP {resp.status_code} (tentativa {tentativa}/2)")
            except requests.RequestException as exc:
                ultima_exc = exc
                logging.warning(f"Casa Mineira erro de rede (tentativa {tentativa}/2): {exc}")
            if tentativa < 2:
                time.sleep(2)
        if ultima_exc:
            raise ultima_exc
        raise RuntimeError(f"Casa Mineira falhou após 2 tentativas em {url}")

    def buscar_imoveis(self):
        imoveis = []
        vistos = set()
        logging.info("--- Casa Mineira: Coletando imóveis ---")

        session = requests.Session()
        url_atual = self.list_url
        pagina = 1
        try:
            while url_atual and pagina <= 10:
                resp = self._buscar_pagina(session, url_atual)
                if resp.status_code != 200:
                    raise RuntimeError(f"Casa Mineira retornou HTTP {resp.status_code} em {url_atual}")

                state = self._extrair_preloaded_state(resp.text)
                if not state:
                    raise RuntimeError("Casa Mineira não retornou __PRELOADED_STATE__ (possível bloqueio ou mudança no HTML)")

                list_store = state.get("listStore") or {}
                postings = list_store.get("listPostings") or []
                for post in postings:
                    try:
                        item = self._padronizar_post(post)
                        if item and item["id_unico"] not in vistos:
                            vistos.add(item["id_unico"])
                            imoveis.append(item)
                    except Exception:
                        logging.exception("Erro ao padronizar item Casa Mineira")

                paging = list_store.get("paging") or {}
                next_page = paging.get("nextPage")
                if not next_page or paging.get("lastPage"):
                    break
                url_atual = f"{self.site_url}{next_page}" if str(next_page).startswith("/") else next_page
                pagina += 1
        finally:
            session.close()

        return imoveis


if __name__ == "__main__":
    c = CasaMineiraCrawler()
    res = c.buscar_imoveis()
    print(f"Total Casa Mineira: {len(res)}")

