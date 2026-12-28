from typing import Dict, Optional

from .bairros_globais import (
    BAIRRO_NAO_INFORMADO,
    BAIRRO_ZONA_RURAL,
    BAIRROS_GLOBAIS,
    BAIRROS_INVALIDOS,
    BAIRROS_INVALIDOS_POR_CIDADE,
    TERMOS_PARENTESES_IGNORAR,
    PREFIXOS_NAO_BAIRRO,
    TERMOS_BAIRRO_DESCRICAO,
    PADROES_EDIFICIO_LANCAMENTO,
)
from .bairros_mg import (
    BAIRRO_COLINAS_DEL_REY,
    BAIRRO_VILA_NS_FATIMA,
    BAIRRO_JARDIM_COLONIA,
    BAIRRO_RESIDENCIAL_LENHEIRO,
    BAIRRO_MONTE_VERDE,
    BAIRRO_RECANTO_DA_SERRA,
    BAIRRO_CAIXA_DAGUA,
    BAIRRO_BICHINHO,
    BAIRROS_MG_COMUNS,
    BAIRROS_POR_CIDADE_MG,
)
from .bairros_sp import (
    BAIRROS_SP_COMUNS,
    BAIRROS_POR_CIDADE_SP,
)

# Mapa por cidade (consulta prioritária antes dos dicionários comuns/globais)
BAIRROS_POR_CIDADE: Dict[str, Dict[str, str]] = {
    **BAIRROS_POR_CIDADE_MG,
    **BAIRROS_POR_CIDADE_SP,
}

# Dicionário plano unificado (mantido para compatibilidade com backend/api.py e imports legados)
BAIRROS_CANONICOS: Dict[str, str] = {
    **BAIRROS_GLOBAIS,
    **BAIRROS_MG_COMUNS,
    **BAIRROS_SP_COMUNS,
}


def obter_bairro_canonico(chave_b: str, chave_c: str = "", uf: str = "") -> Optional[str]:
    """
    Consulta o nome canônico de um bairro priorizando o dicionário específico da cidade,
    depois o dicionário comum do estado (MG ou SP) e os nomes globais.
    """
    if not chave_b:
        return None
    if chave_c:
        mapa_cidade = BAIRROS_POR_CIDADE.get(chave_c)
        if mapa_cidade and chave_b in mapa_cidade:
            return mapa_cidade[chave_b]

    uf_norm = (uf or "").strip().upper()
    if uf_norm == "MG":
        return BAIRROS_MG_COMUNS.get(chave_b) or BAIRROS_GLOBAIS.get(chave_b)
    if uf_norm == "SP":
        return BAIRROS_SP_COMUNS.get(chave_b) or BAIRROS_GLOBAIS.get(chave_b)
    if uf_norm:
        return BAIRROS_GLOBAIS.get(chave_b)
    return BAIRROS_CANONICOS.get(chave_b)


__all__ = [
    "BAIRRO_NAO_INFORMADO",
    "BAIRRO_ZONA_RURAL",
    "BAIRRO_COLINAS_DEL_REY",
    "BAIRRO_VILA_NS_FATIMA",
    "BAIRRO_JARDIM_COLONIA",
    "BAIRRO_RESIDENCIAL_LENHEIRO",
    "BAIRRO_MONTE_VERDE",
    "BAIRRO_RECANTO_DA_SERRA",
    "BAIRRO_CAIXA_DAGUA",
    "BAIRRO_BICHINHO",
    "BAIRROS_GLOBAIS",
    "BAIRROS_MG_COMUNS",
    "BAIRROS_SP_COMUNS",
    "BAIRROS_POR_CIDADE",
    "BAIRROS_CANONICOS",
    "BAIRROS_INVALIDOS",
    "BAIRROS_INVALIDOS_POR_CIDADE",
    "TERMOS_PARENTESES_IGNORAR",
    "PREFIXOS_NAO_BAIRRO",
    "TERMOS_BAIRRO_DESCRICAO",
    "PADROES_EDIFICIO_LANCAMENTO",
    "obter_bairro_canonico",
]
