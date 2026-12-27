import json
import logging
import re
import threading
import time
from typing import Any, Dict, List, Optional, Set
import requests

from backend.normalizer import MAX_FOTOS_IMOVEL, normalizar_imovel

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

_NEXT_DATA_RE = re.compile(
    r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>',
    re.DOTALL | re.IGNORECASE,
)


class BaseArboCrawler:
    """
    Crawler base para imobiliárias hospedadas na plataforma Arbo / Superlógica.
    Extrai os IDs de imóveis do `__NEXT_DATA__` (`props.pageProps.locations`) e busca
    os detalhes em lote via API `get-imoveis-new`.
    Não filtra por cidade: captura todos os imóveis da imobiliária.
    """

    _api_semaphore = threading.Semaphore(2)
    API_URL = "https://api-site.arboimoveis.com.br/api/imoveis-replica/get-imoveis-new"
    BATCH_SIZE = 40

    def __init__(
        self,
        site_url: str,
        imobiliaria_nome: str,
        prefixo_id: str,
        max_batches: int = 0,
    ):
        self.site_url = site_url.rstrip("/")
        self.imobiliaria_nome = imobiliaria_nome
        self.prefixo_id = prefixo_id
        self.max_batches = max_batches
        self.headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
            ),
            "Accept": "text/html,application/xhtml+xml,application/json,*/*",
        }
        self.session = requests.Session()
        self.session.headers.update(self.headers)

    @staticmethod
    def _to_float(valor: Any) -> float:
        if valor is None:
            return 0.0
        try:
            return float(str(valor).replace(",", ".").strip())
        except (ValueError, TypeError):
            return 0.0

    @staticmethod
    def _to_int(valor: Any) -> int:
        if valor is None:
            return 0
        try:
            return int(float(str(valor).replace(",", ".").strip()))
        except (ValueError, TypeError):
            return 0

    def _obter_location_ids(self, slug_modalidade: str, max_tentativas: int = 3) -> List[int]:
        url = f"{self.site_url}/imoveis/{slug_modalidade}"
        for tentativa in range(1, max_tentativas + 1):
            try:
                response = self.session.get(url, timeout=30)
                if response.status_code != 200:
                    logging.warning(
                        "[%s] HTTP %s ao carregar %s (tentativa %d/%d).",
                        self.imobiliaria_nome,
                        response.status_code,
                        url,
                        tentativa,
                        max_tentativas,
                    )
                    if tentativa < max_tentativas:
                        time.sleep(1.5 * tentativa)
                    continue

                match = _NEXT_DATA_RE.search(response.text)
                if not match:
                    logging.warning("[%s] __NEXT_DATA__ não encontrado em %s.", self.imobiliaria_nome, url)
                    return []

                data = json.loads(match.group(1))
                locations = (data.get("props") or {}).get("pageProps", {}).get("locations") or []
                ids: List[int] = []
                vistos: Set[int] = set()
                for loc in locations:
                    if isinstance(loc, dict) and loc.get("id") is not None:
                        try:
                            loc_id = int(loc["id"])
                        except (ValueError, TypeError):
                            continue
                        if loc_id not in vistos:
                            vistos.add(loc_id)
                            ids.append(loc_id)
                return ids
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
            except (ValueError, KeyError) as exc:
                logging.warning("[%s] Erro ao parsear __NEXT_DATA__ em %s: %s", self.imobiliaria_nome, url, exc)
                return []
        return []

    def _buscar_lote(self, lote_ids: List[int], max_tentativas: int = 3, timeout: int = 30) -> List[Dict[str, Any]]:
        params = {"where": json.dumps({"id": {"inq": lote_ids}})}
        headers = {"From": "NEXT", "Accept": "application/json", "Referer": f"{self.site_url}/"}
        for tentativa in range(1, max_tentativas + 1):
            try:
                with self._api_semaphore:
                    time.sleep(0.2)
                    response = self.session.get(
                        self.API_URL,
                        params=params,
                        headers=headers,
                        timeout=timeout,
                    )

                if response.status_code == 200:
                    payload = response.json()
                    if isinstance(payload, list):
                        return payload
                    if isinstance(payload, dict):
                        return payload.get("data") or payload.get("imoveis") or []
                    return []

                if response.status_code == 429 or response.status_code >= 500:
                    logging.warning(
                        "[%s] HTTP %s na API Arbo (tentativa %d/%d).",
                        self.imobiliaria_nome,
                        response.status_code,
                        tentativa,
                        max_tentativas,
                    )
                else:
                    logging.error(
                        "[%s] HTTP %s inesperado na API Arbo: %s",
                        self.imobiliaria_nome,
                        response.status_code,
                        response.text[:200],
                    )
                    return []
            except (requests.exceptions.Timeout, requests.exceptions.ConnectionError) as exc:
                logging.warning(
                    "[%s] %s na API Arbo (tentativa %d/%d).",
                    self.imobiliaria_nome,
                    type(exc).__name__,
                    tentativa,
                    max_tentativas,
                )
            except ValueError as exc:
                logging.warning("[%s] JSON inválido na API Arbo: %s", self.imobiliaria_nome, exc)
                return []

            if tentativa < max_tentativas:
                time.sleep(1.5 * tentativa)
        return []

    def _extrair_fotos(self, item: Dict[str, Any]) -> List[str]:
        fotos_raw = item.get("fotos") or []
        fotos: List[str] = []
        vistos: Set[str] = set()
        for f in fotos_raw:
            url = f.get("imvft_url") if isinstance(f, dict) else f
            if url:
                url_str = str(url).strip()
                if url_str and url_str not in vistos:
                    vistos.add(url_str)
                    fotos.append(url_str)
            if len(fotos) >= MAX_FOTOS_IMOVEL:
                break
        return fotos

    def _padronizar_item(
        self,
        item: Dict[str, Any],
        modalidade_nome: str,
        ids_vistos: Set[str],
    ) -> Optional[Dict[str, Any]]:
        cod = str(item.get("imv_cod_gaia") or item.get("imv_cod_origem") or item.get("id") or "").strip()
        if not cod:
            return None

        id_unico = f"{self.prefixo_id}_{cod}"
        if id_unico in ids_vistos:
            if modalidade_nome == "ALUGUEL" and f"{id_unico}_ALUG" not in ids_vistos:
                id_unico = f"{id_unico}_ALUG"
            else:
                return None
        ids_vistos.add(id_unico)

        preco_venda = self._to_float(item.get("imv_preco_venda"))
        preco_locacao = self._to_float(item.get("imv_preco_locacao"))
        preco = preco_locacao if modalidade_nome == "ALUGUEL" else preco_venda

        url_amiga = str(item.get("url_amiga") or "").strip()
        if url_amiga.startswith("http"):
            link = url_amiga
        elif url_amiga.startswith("/"):
            link = f"{self.site_url}{url_amiga}"
        elif url_amiga:
            link = f"{self.site_url}/imovel/{url_amiga}"
        else:
            link = f"{self.site_url}/imovel/{cod}"

        tipo_obj = item.get("tipo_imovel")
        tipo_raw = tipo_obj.get("timv_nome") if isinstance(tipo_obj, dict) else (item.get("timv_nome") or "")

        return normalizar_imovel({
            "id_unico": id_unico,
            "imobiliaria": self.imobiliaria_nome,
            "codigo_original": cod,
            "titulo": item.get("imv_titulo") or "",
            "modalidade": modalidade_nome,
            "tipo": tipo_raw or "Imóvel",
            "preco": preco,
            "bairro": item.get("imv_bairro") or "Não Informado",
            "cidade": item.get("imv_cidade") or "São José dos Campos",
            "quartos": self._to_int(item.get("imv_qtd_dorm")),
            "banheiros": self._to_int(item.get("imv_qtd_banheiros")),
            "vagas": self._to_int(item.get("imv_qtd_vagas")),
            "area_util": self._to_float(item.get("imv_area_util")),
            "area_total": self._to_float(item.get("imv_area_total")),
            "link": link,
            "fotos": self._extrair_fotos(item),
            "extras": {
                "subtipo": tipo_raw or None,
                "logradouro": item.get("imv_endereco"),
                "numero": item.get("imv_end_numero"),
                "estado": item.get("imv_estado"),
                "condominio": self._to_float(item.get("imv_preco_cond")),
                "iptu": self._to_float(item.get("imv_preco_iptu")),
                "arbo_id": item.get("id"),
            },
        })

    def _coletar_modalidade(
        self,
        slug_modalidade: str,
        modalidade_nome: str,
        ids_vistos: Set[str],
    ) -> List[Dict[str, Any]]:
        logging.info("--- %s: %s ---", self.imobiliaria_nome, modalidade_nome)
        location_ids = self._obter_location_ids(slug_modalidade)
        if not location_ids:
            logging.info("[%s] %s: nenhum location ID encontrado.", self.imobiliaria_nome, modalidade_nome)
            return []

        coletados: List[Dict[str, Any]] = []
        total_lotes = (len(location_ids) + self.BATCH_SIZE - 1) // self.BATCH_SIZE
        if self.max_batches:
            total_lotes = min(total_lotes, self.max_batches)

        for idx_lote in range(total_lotes):
            inicio = idx_lote * self.BATCH_SIZE
            lote_ids = location_ids[inicio:inicio + self.BATCH_SIZE]
            itens = self._buscar_lote(lote_ids)
            for item in itens:
                if not isinstance(item, dict):
                    continue
                padronizado = self._padronizar_item(item, modalidade_nome, ids_vistos)
                if padronizado:
                    coletados.append(padronizado)

        logging.info(
            "[%s] %s: %d imóveis capturados (%d/%d IDs consultados).",
            self.imobiliaria_nome,
            modalidade_nome,
            len(coletados),
            min(total_lotes * self.BATCH_SIZE, len(location_ids)),
            len(location_ids),
        )
        return coletados

    def buscar_imoveis(self) -> List[Dict[str, Any]]:
        todos: List[Dict[str, Any]] = []
        ids_vistos: Set[str] = set()
        try:
            for slug, nome in (("a-venda", "VENDA"), ("para-alugar", "ALUGUEL")):
                todos.extend(self._coletar_modalidade(slug, nome, ids_vistos))
        finally:
            self.session.close()
        return todos
