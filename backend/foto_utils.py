import re
import unicodedata
from typing import Any, Dict

PADRAO_HOMECLIX_S3 = re.compile(
    r"^(?:https?:)?/{0,2}(?:"
    r"(?:homeclix|crmdataclix)\.s3(?:\.[a-z0-9-]+)?\.amazonaws\.com(?:/homeclix(?=/|$))?/?|"
    r"s3(?:\.[a-z0-9-]+)?\.amazonaws\.com/(?:homeclix|crmdataclix)(?:/homeclix(?=/|$))?/?"
    r")",
    re.IGNORECASE,
)
BUNNY_CDN_HOMECLIX = "https://homeclix.b-cdn.net/"
TERRA_SITE_BASE = "https://www.terradosimoveis.com.br"


def normalizar_url_foto(url: str) -> str:
    """
    Substitui endpoints privados/bloqueados do S3 da Homeclix/DataClix
    pelo endereço público oficial BunnyCDN (https://homeclix.b-cdn.net/).
    """
    if not url or not isinstance(url, str):
        return ""
    limpa = url.strip()
    if PADRAO_HOMECLIX_S3.search(limpa):
        return PADRAO_HOMECLIX_S3.sub(BUNNY_CDN_HOMECLIX, limpa)
    return limpa


def _slugify_terra(texto: Any) -> str:
    if not texto:
        return ""
    norm = unicodedata.normalize("NFD", str(texto).lower())
    sem_acentos = "".join(c for c in norm if unicodedata.category(c) != "Mn")
    limpo = re.sub(r"[^\w\s-]", "", sem_acentos)
    limpo = re.sub(r"\s+", "-", limpo)
    limpo = re.sub(r"-+", "-", limpo)
    return limpo.strip("-")


def _extrair_texto_campo(valor: Any) -> str:
    if isinstance(valor, dict):
        return str(valor.get("nome") or "").strip()
    return str(valor or "").strip()


def normalizar_link_terra_dos_imoveis(imovel: Dict[str, Any]) -> str:
    """
    Gera a URL pública no padrão Next.js exigido pela Terra dos Imóveis:
    https://www.terradosimoveis.com.br/imovel/<slug>--<idInterno>
    """
    if not isinstance(imovel, dict):
        return ""

    link_atual = str(imovel.get("link") or "").strip()
    cod = str(imovel.get("codigo_original") or imovel.get("idInterno") or "").strip()
    if not cod:
        return link_atual

    prefixo_site = f"{TERRA_SITE_BASE}/imovel/"
    if link_atual.startswith(prefixo_site) and f"--{cod}" in link_atual:
        return link_atual

    mod_bruta = str(imovel.get("modalidade") or "").lower()
    modalidade = "aluguel" if ("alug" in mod_bruta or "loca" in mod_bruta) else "venda"

    tipo_str = _extrair_texto_campo(imovel.get("tipo"))
    tipo_slug = _slugify_terra(tipo_str)

    partes = []
    if tipo_slug.startswith(modalidade):
        partes.append(tipo_slug)
    else:
        partes.append(modalidade)
        if tipo_slug:
            partes.append(tipo_slug)

    extras = imovel.get("extras") if isinstance(imovel.get("extras"), dict) else {}
    subtipo_str = _extrair_texto_campo(extras.get("subtipo") or imovel.get("subtipo"))
    if subtipo_str and subtipo_str.lower() not in {"padrão", "padrao"}:
        partes.append(_slugify_terra(subtipo_str))

    try:
        quartos = int(imovel.get("quartos") or 0)
    except (ValueError, TypeError):
        quartos = 0
    if quartos > 0:
        partes.append(f"{quartos}-quarto" if quartos == 1 else f"{quartos}-quartos")

    bairro = _extrair_texto_campo(imovel.get("bairro"))
    if bairro and bairro.lower() not in {"não informado", "nao informado"}:
        partes.append(_slugify_terra(bairro))

    cidade = _extrair_texto_campo(imovel.get("cidade"))
    if cidade:
        partes.append(_slugify_terra(cidade))

    uf = _extrair_texto_campo(extras.get("estado_sigla") or imovel.get("estadoSigla") or "mg")
    if uf:
        partes.append(_slugify_terra(uf))

    slug = "-".join(p for p in partes if p)
    return f"{prefixo_site}{slug}--{cod}"

