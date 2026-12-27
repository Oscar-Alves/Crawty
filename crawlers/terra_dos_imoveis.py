import logging
import time
import requests
from backend.foto_utils import normalizar_link_terra_dos_imoveis
from backend.normalizer import normalizar_imovel
from crawlers.html_utils import extrair_float, extrair_int

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")

TERRA_TOKEN = (
    "AKGYqUJzBDIXWXFZtxVBprRofZsRZHxlcamUMdEVKdczvQHseTupRmPjgXyApcRHEeet"
    "FVMroPpjxjcNTydMkSgTbdazGXJTVdoEqQDODYYNFNkwMPDgWRUFwApnxAJx"
)


class TerraDosImoveisCrawler:
    """
    Crawler para Terra dos Imóveis (https://www.terradosimoveis.com.br/).
    Consome a API dedicada Homeclix/DataClix (`terra-api.dataclix.app.br/terra-dos-imoveis`).
    """

    def __init__(self):
        self.site_url = "https://www.terradosimoveis.com.br"
        self.api_base = "https://terra-api.dataclix.app.br/terra-dos-imoveis"
        self.headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            "Content-Type": "application/json",
            "Authorization": f"Bearer {TERRA_TOKEN}",
        }
        self.session = requests.Session()
        self.session.headers.update(self.headers)

    def _extrair_nome_campo(self, val, padrao=""):
        if isinstance(val, dict):
            return val.get("nome") or padrao
        return str(val).strip() if val else padrao

    def _padronizar_item(self, item: dict, modalidade_nome: str):
        cod = str(item.get("idInterno") or item.get("id") or "").strip()
        if not cod:
            return None

        tipo = self._extrair_nome_campo(item.get("tipo"), "Imóvel")
        subtipo = self._extrair_nome_campo(item.get("subtipo"), "")
        bairro = item.get("bairro") or "Não Informado"
        cidade = item.get("cidade") or "São João del Rei"
        estado_sigla = (item.get("estadoSigla") or "MG").strip()
        quartos = extrair_int(item.get("quartos"))
        titulo = item.get("titulo") or f"{tipo} em {bairro}"
        link = normalizar_link_terra_dos_imoveis({
            "codigo_original": cod,
            "modalidade": modalidade_nome,
            "tipo": tipo,
            "subtipo": subtipo,
            "quartos": quartos,
            "bairro": bairro,
            "cidade": cidade,
            "estadoSigla": estado_sigla,
        })

        return normalizar_imovel({
            "id_unico": f"Terra_{cod}",
            "imobiliaria": "Terra dos Imóveis",
            "codigo_original": cod,
            "titulo": titulo,
            "modalidade": modalidade_nome,
            "tipo": tipo,
            "preco": extrair_float(item.get("valor")),
            "bairro": bairro,
            "cidade": cidade,
            "quartos": quartos,
            "banheiros": extrair_int(item.get("banheiros")),
            "vagas": extrair_int(item.get("garagens")),
            "area_util": extrair_float(item.get("areaConstruida")),
            "area_total": extrair_float(item.get("areaTerreno")),
            "link": link,
            "fotos": item.get("fotos") or [],
            "extras": {
                "subtipo": subtipo or None,
                "logradouro": item.get("logradouro"),
                "numero": item.get("numero"),
                "suites": extrair_int(item.get("suites")),
                "estado_sigla": estado_sigla,
            }
        })

    def _post_com_retry(self, url: str, payload: dict, max_tentativas: int = 3, timeout: int = 35):
        for tentativa in range(1, max_tentativas + 1):
            try:
                resp = self.session.post(url, json=payload, timeout=timeout)
                if resp.status_code in (200, 201):
                    return resp.json()
                if resp.status_code == 429 or resp.status_code >= 500:
                    logging.warning(
                        "[Terra dos Imóveis] HTTP %s na tentativa %d/%d em %s",
                        resp.status_code,
                        tentativa,
                        max_tentativas,
                        url,
                    )
                else:
                    logging.error("[Terra dos Imóveis] Erro HTTP %s em %s", resp.status_code, url)
                    return None
            except requests.RequestException as exc:
                logging.warning(
                    "[Terra dos Imóveis] %s na tentativa %d/%d em %s",
                    type(exc).__name__,
                    tentativa,
                    max_tentativas,
                    url,
                )
            if tentativa < max_tentativas:
                time.sleep(tentativa * 2)
        return None

    def _obter_total_modalidade(self, modalidade_nome: str) -> int:
        dados = self._post_com_retry(
            f"{self.api_base}/cidades/filtrar/tem-imovel",
            {"modalidade": modalidade_nome},
            max_tentativas=2,
            timeout=25,
        )
        if isinstance(dados, list):
            return sum(int(c.get("imoveis") or 0) for c in dados)
        return 1500

    def _processar_lote(self, lista: list, modalidade_nome: str, vistos: set, destino: list) -> int:
        novos = 0
        for raw in lista:
            try:
                item = self._padronizar_item(raw, modalidade_nome)
                if not item:
                    continue
                uid = item["id_unico"]
                if uid in vistos and modalidade_nome == "ALUGUEL" and f"{uid}_ALUG" not in vistos:
                    uid = f"{uid}_ALUG"
                    item["id_unico"] = uid
                if uid not in vistos:
                    vistos.add(uid)
                    destino.append(item)
                    novos += 1
            except Exception:
                logging.exception("Erro ao padronizar item Terra dos Imóveis")
        return novos

    def _coletar_modalidade(self, modalidade_nome: str, vistos: set):
        coletados = []
        limite = max(200, self._obter_total_modalidade(modalidade_nome) + 100)
        skip = 0
        take = 100
        logging.info(f"--- Terra dos Imóveis: {modalidade_nome} (limite estimado={limite}) ---")

        while skip < limite:
            url = f"{self.api_base}/imovel/filtrar/skip/{skip}/take/{take}"
            dados = self._post_com_retry(url, {"modalidade": [modalidade_nome]})
            if not isinstance(dados, dict):
                break
            lista = dados.get("imoveis") or []
            if not lista:
                break
            if self._processar_lote(lista, modalidade_nome, vistos, coletados) == 0:
                break
            skip += take

        return coletados

    def buscar_imoveis(self):
        todos = []
        vistos = set()
        try:
            todos.extend(self._coletar_modalidade("VENDA", vistos))
            todos.extend(self._coletar_modalidade("ALUGUEL", vistos))
        finally:
            self.session.close()
        return todos


if __name__ == "__main__":
    c = TerraDosImoveisCrawler()
    res = c.buscar_imoveis()
    print(f"Total Terra dos Imóveis: {len(res)}")

