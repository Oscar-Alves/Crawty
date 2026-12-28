import html
import re
import unicodedata
from typing import Dict, Any, Tuple, Optional
try:
    from foto_utils import normalizar_url_foto, normalizar_link_terra_dos_imoveis
    from normalizacao_dados import (
        BAIRRO_NAO_INFORMADO,
        BAIRRO_ZONA_RURAL,
        BAIRRO_COLINAS_DEL_REY,
        BAIRRO_VILA_NS_FATIMA,
        BAIRRO_JARDIM_COLONIA,
        BAIRRO_RESIDENCIAL_LENHEIRO,
        BAIRRO_MONTE_VERDE,
        BAIRRO_RECANTO_DA_SERRA,
        BAIRRO_CAIXA_DAGUA,
        BAIRRO_BICHINHO,
        BAIRROS_CANONICOS,
        BAIRROS_GLOBAIS,
        BAIRROS_MG_COMUNS,
        BAIRROS_SP_COMUNS,
        BAIRROS_POR_CIDADE,
        BAIRROS_INVALIDOS,
        BAIRROS_INVALIDOS_POR_CIDADE,
        TERMOS_PARENTESES_IGNORAR,
        PREFIXOS_NAO_BAIRRO,
        TERMOS_BAIRRO_DESCRICAO,
        PADROES_EDIFICIO_LANCAMENTO,
        obter_bairro_canonico,
    )
except ImportError:
    from backend.foto_utils import normalizar_url_foto, normalizar_link_terra_dos_imoveis
    from backend.normalizacao_dados import (
        BAIRRO_NAO_INFORMADO,
        BAIRRO_ZONA_RURAL,
        BAIRRO_COLINAS_DEL_REY,
        BAIRRO_VILA_NS_FATIMA,
        BAIRRO_JARDIM_COLONIA,
        BAIRRO_RESIDENCIAL_LENHEIRO,
        BAIRRO_MONTE_VERDE,
        BAIRRO_RECANTO_DA_SERRA,
        BAIRRO_CAIXA_DAGUA,
        BAIRRO_BICHINHO,
        BAIRROS_CANONICOS,
        BAIRROS_GLOBAIS,
        BAIRROS_MG_COMUNS,
        BAIRROS_SP_COMUNS,
        BAIRROS_POR_CIDADE,
        BAIRROS_INVALIDOS,
        BAIRROS_INVALIDOS_POR_CIDADE,
        TERMOS_PARENTESES_IGNORAR,
        PREFIXOS_NAO_BAIRRO,
        TERMOS_BAIRRO_DESCRICAO,
        PADROES_EDIFICIO_LANCAMENTO,
        obter_bairro_canonico,
    )

MAX_FOTOS_IMOVEL = 10
CIDADE_SJDR = "São João del Rei"
CIDADE_TREMEMBE = "Tremembé"
CIDADE_TIRADENTES = "Tiradentes"

SUBTIPO_SITIO = "Sítio"
SUBTIPO_PADRAO = "Padrão"
SUBTIPO_PONTO_COMERCIAL = "Ponto Comercial"
SUBTIPO_SALA_COMERCIAL = "Sala Comercial"
SUBTIPO_GALPAO = "Galpão/Depósito"
CHAVE_PONTO_COMERCIAL = "ponto comercial"


def _limpar_texto_bruto(texto: Optional[str]) -> str:
    if texto is None:
        return ""
    desescapado = html.unescape(html.unescape(str(texto)))
    sem_nbsp = re.sub(r"&nbsp;?", " ", desescapado, flags=re.IGNORECASE).replace("\xa0", " ")
    return re.sub(r"\s+", " ", sem_nbsp).strip()


def _remover_acentos(texto: str) -> str:
    if not texto:
        return ""
    normalizado = unicodedata.normalize("NFKD", str(texto))
    return "".join(c for c in normalizado if not unicodedata.combining(c))


def _chave_comparacao(texto: str) -> str:
    limpo = _remover_acentos(_limpar_texto_bruto(texto)).lower().strip()
    limpo = re.sub(r"[^a-z0-9\s]", " ", limpo)
    return re.sub(r"\s+", " ", limpo).strip()


# Mapeamento canônico de cidades (chave sem acento/minúscula -> Nome Canônico)
CIDADES_CANONICAS = {
    "sao joao del rei": CIDADE_SJDR,
    "sao joao del-rei": CIDADE_SJDR,
    "sjdr": CIDADE_SJDR,
    "tiradentes": CIDADE_TIRADENTES,
    "santa cruz de minas": "Santa Cruz de Minas",
    "barbacena": "Barbacena",
    "barroso": "Barroso",
    "prados": "Prados",
    "resende costa": "Resende Costa",
    "coronel xavier chaves": "Coronel Xavier Chaves",
    "ritapolis": "Ritápolis",
    "rirapolis": "Ritápolis",
    "andrelandia": "Andrelândia",
    "divinopolis": "Divinópolis",
    "entre rios de minas": "Entre Rios de Minas",
    "guarani": "Guarani",
    "juatuba": "Juatuba",
    "ribeirao vermelho": "Ribeirão Vermelho",
    "antonio carlos": "Antônio Carlos",
    "nazareno": "Nazareno",
    "itutinga": "Itutinga",
    "carrancas": "Carrancas",
    "dores de campos": "Dores de Campos",
    "madre de deus de minas": "Madre de Deus de Minas",
    "madre de deus": "Madre de Deus de Minas",
    "conceicao da barra de minas": "Conceição da Barra de Minas",
    "lagoa dourada": "Lagoa Dourada",
    "piedade do rio grande": "Piedade do Rio Grande",
    "sao tiago": "São Tiago",
    "sao vicente de minas": "São Vicente de Minas",
    "alfredo vasconcelos": "Alfredo Vasconcelos",
    "ibertioga": "Ibertioga",
    "carandai": "Carandaí",
    "santa barbara do tugurio": "Santa Bárbara do Tugúrio",
    "alto rio doce": "Alto Rio Doce",
    "santos dumont": "Santos Dumont",
    "conselheiro lafaiete": "Conselheiro Lafaiete",
    "juiz de fora": "Juiz de Fora",
    "lavras": "Lavras",
    "belo horizonte": "Belo Horizonte",
    "bom sucesso": "Bom Sucesso",
    "itabirito": "Itabirito",
    "ribeirao das neves": "Ribeirão das Neves",
    "visconde do rio branco": "Visconde do Rio Branco",
    "porto firme": "Porto Firme",
    "ituiutaba": "Ituiutaba",
    "araxa": "Araxá",
    "tremembe": CIDADE_TREMEMBE,
    "rio de janeiro": "Rio de Janeiro",
    "niteroi": "Niterói",
    "cabo frio": "Cabo Frio",
    "itaguai": "Itaguaí",
    "sao pedro da aldeia": "São Pedro da Aldeia",
    "braganca paulista": "Bragança Paulista",
    "caldas novas": "Caldas Novas",
    "salvador": "Salvador",
    "ilheus": "Ilhéus",
    "souto soares": "Souto Soares",
    "centenario do sul": "Centenário do Sul",
    "taguatinga": "Taguatinga",
    # Vale do Paraíba / Litoral Norte SP / Região Metropolitana SP
    "sao jose dos campos": "São José dos Campos",
    "sjc": "São José dos Campos",
    "jacarei": "Jacareí",
    "taubate": "Taubaté",
    "cacapava": "Caçapava",
    "pindamonhangaba": "Pindamonhangaba",
    "guaratingueta": "Guaratinguetá",
    "lorena": "Lorena",
    "cruzeiro": "Cruzeiro",
    "campos do jordao": "Campos do Jordão",
    "santa branca": "Santa Branca",
    "paraibuna": "Paraibuna",
    "igarata": "Igaratá",
    "jambeiro": "Jambeiro",
    "monteiro lobato": "Monteiro Lobato",
    "sao bento do sapucai": "São Bento do Sapucaí",
    "santo antonio do pinhal": "Santo Antônio do Pinhal",
    "caraguatatuba": "Caraguatatuba",
    "sao sebastiao": "São Sebastião",
    "ubatuba": "Ubatuba",
    "ilhabela": "Ilhabela",
    "mogi das cruzes": "Mogi das Cruzes",
    "guararema": "Guararema",
    "santa isabel": "Santa Isabel",
    "sao paulo": "São Paulo",
    "guarulhos": "Guarulhos",
    "atibaia": "Atibaia",
    "campinas": "Campinas",
    "santos": "Santos",
    "bertioga": "Bertioga",
    "salesopolis": "Salesópolis",
    "redencao da serra": "Redenção da Serra",
    "natividade da serra": "Natividade da Serra",
    "sao luiz do paraitinga": "São Luiz do Paraitinga",
    "sao luis do paraitinga": "São Luiz do Paraitinga",
    "cunha": "Cunha",
    "potim": "Potim",
    "aparecida": "Aparecida",
    "cachoeira paulista": "Cachoeira Paulista",
    "roseira": "Roseira",
    "lagoinha": "Lagoinha",
    "piquete": "Piquete",
    "aruja": "Arujá",
    "suzano": "Suzano",
    "poa": "Poá",
    "mairipora": "Mairiporã",
    "nazare paulista": "Nazaré Paulista",
    "joanopolis": "Joanópolis",
    "piracaia": "Piracaia",
    "itatiaia": "Itatiaia",
    "itanhaem": "Itanhaém",
    "sao bernardo do campo": "São Bernardo do Campo",
    "uberaba": "Uberaba",
    "jandira": "Jandira",
    "peruibe": "Peruíbe",
    "santana de parnaiba": "Santana de Parnaíba",
    "barueri": "Barueri",
    "canas": "Canas",
    "ouro preto": "Ouro Preto",
}

ESTADOS_NOMES_PARA_UF = {
    "acre": "AC",
    "ac": "AC",
    "alagoas": "AL",
    "al": "AL",
    "amapa": "AP",
    "ap": "AP",
    "amazonas": "AM",
    "am": "AM",
    "bahia": "BA",
    "ba": "BA",
    "ceara": "CE",
    "ce": "CE",
    "distrito federal": "DF",
    "df": "DF",
    "espirito santo": "ES",
    "es": "ES",
    "goias": "GO",
    "go": "GO",
    "maranhao": "MA",
    "ma": "MA",
    "mato grosso": "MT",
    "mt": "MT",
    "mato grosso do sul": "MS",
    "ms": "MS",
    "minas gerais": "MG",
    "mg": "MG",
    "para": "PA",
    "pa": "PA",
    "paraiba": "PB",
    "pb": "PB",
    "parana": "PR",
    "pr": "PR",
    "pernambuco": "PE",
    "pe": "PE",
    "piaui": "PI",
    "pi": "PI",
    "rio de janeiro": "RJ",
    "rj": "RJ",
    "rio grande do norte": "RN",
    "rn": "RN",
    "rio grande do sul": "RS",
    "rs": "RS",
    "rondonia": "RO",
    "ro": "RO",
    "roraima": "RR",
    "rr": "RR",
    "santa catarina": "SC",
    "sc": "SC",
    "sao paulo": "SP",
    "sp": "SP",
    "sergipe": "SE",
    "se": "SE",
    "tocantins": "TO",
    "to": "TO",
}

UFS_BRASIL = set(ESTADOS_NOMES_PARA_UF.values())

_CIDADES_SP_KEYS = {
    "tremembe",
    "braganca paulista",
    "sao jose dos campos",
    "sjc",
    "jacarei",
    "taubate",
    "cacapava",
    "pindamonhangaba",
    "guaratingueta",
    "lorena",
    "cruzeiro",
    "campos do jordao",
    "santa branca",
    "paraibuna",
    "igarata",
    "jambeiro",
    "monteiro lobato",
    "sao bento do sapucai",
    "santo antonio do pinhal",
    "caraguatatuba",
    "sao sebastiao",
    "ubatuba",
    "ilhabela",
    "mogi das cruzes",
    "guararema",
    "santa isabel",
    "sao paulo",
    "guarulhos",
    "atibaia",
    "campinas",
    "santos",
    "bertioga",
    "salesopolis",
    "redencao da serra",
    "natividade da serra",
    "sao luiz do paraitinga",
    "sao luis do paraitinga",
    "cunha",
    "potim",
    "aparecida",
    "cachoeira paulista",
    "roseira",
    "lagoinha",
    "piquete",
    "aruja",
    "suzano",
    "poa",
    "mairipora",
    "nazare paulista",
    "joanopolis",
    "piracaia",
    "itanhaem",
    "sao bernardo do campo",
    "jandira",
    "peruibe",
    "santana de parnaiba",
    "barueri",
    "canas",
}

_CIDADES_OUTROS_UFS = {
    "rio de janeiro": "RJ",
    "niteroi": "RJ",
    "cabo frio": "RJ",
    "itaguai": "RJ",
    "sao pedro da aldeia": "RJ",
    "itatiaia": "RJ",
    "caldas novas": "GO",
    "salvador": "BA",
    "ilheus": "BA",
    "souto soares": "BA",
    "centenario do sul": "PR",
    "taguatinga": "DF",
}

CIDADE_PARA_ESTADO: Dict[str, str] = {}
for _chave_cid, _nome_cid in CIDADES_CANONICAS.items():
    if _chave_cid in _CIDADES_SP_KEYS:
        _uf = "SP"
    elif _chave_cid in _CIDADES_OUTROS_UFS:
        _uf = _CIDADES_OUTROS_UFS[_chave_cid]
    else:
        _uf = "MG"
    CIDADE_PARA_ESTADO[_chave_cid] = _uf
    CIDADE_PARA_ESTADO[_chave_comparacao(_nome_cid)] = _uf


def inferir_estado_cidade(cidade: Optional[str], estado_raw: Optional[str] = None) -> str:
    """
    Infere a UF (ex.: 'MG', 'SP') a partir do nome da cidade ou de uma string de estado.
    """
    if cidade:
        chave_cid = _chave_comparacao(cidade)
        if chave_cid in CIDADE_PARA_ESTADO:
            return CIDADE_PARA_ESTADO[chave_cid]

    if estado_raw:
        chave_uf = _chave_comparacao(estado_raw)
        if chave_uf in ESTADOS_NOMES_PARA_UF:
            return ESTADOS_NOMES_PARA_UF[chave_uf]
        if len(chave_uf) == 2 and chave_uf.upper() in UFS_BRASIL:
            return chave_uf.upper()

    return ""


def obter_cidades_canonicas_por_estado(uf: str) -> list:
    """
    Retorna os nomes canônicos de todas as cidades mapeadas para a UF informada.
    """
    uf_norm = (uf or "").strip().upper()
    if not uf_norm:
        return []
    cidades = {
        nome_cid
        for chave_cid, nome_cid in CIDADES_CANONICAS.items()
        if CIDADE_PARA_ESTADO.get(chave_cid) == uf_norm
    }
    return sorted(cidades)

# Bairros macro que, quando aparecem junto de um loteamento/sub-bairro entre parênteses,
# cedem lugar ao nome específico do loteamento/sub-bairro.
BAIRROS_MACRO_KEYS = {
    "colonia do marcal",
    "fabricas",
    "centro",
    "bonfim",
    "matosinhos",
    "matozinhos",
    "tejuco",
    "caieiras",
}

PALAVRAS_MINUSCULAS = {"de", "da", "do", "das", "dos", "e", "em", "no", "na", "nos", "nas", "del"}
ALGARISMOS_ROMANOS = {"i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii"}
TERMOS_ANUNCIO_CIDADE = ("fazenda", "sitio", "chacara", "casa", "lote", "hectare", "apartamento", "imoveis")

_ABREVIACOES_PREFIXO_BAIRRO = (
    (re.compile(r"^(?:jd\.\s*|jd\s+)", re.IGNORECASE), "Jardim "),
    (re.compile(r"^(?:pq\.\s*|pq\s+)", re.IGNORECASE), "Parque "),
    (re.compile(r"^(?:vl\.\s*|vl\s+)", re.IGNORECASE), "Vila "),
    (re.compile(r"^(?:cid\.\s*|cid\s+)", re.IGNORECASE), "Cidade "),
    (re.compile(r"^(?:chs\.\s*|chs\s+)", re.IGNORECASE), "Chácaras "),
    (re.compile(r"^(?:ch\.\s*|ch\s+)", re.IGNORECASE), "Chácaras "),
    (re.compile(r"^(?:conj\.\s*|conj\s+)", re.IGNORECASE), "Conjunto "),
    (re.compile(r"^(?:res\.\s*|res\s+)", re.IGNORECASE), "Residencial "),
    (re.compile(r"^(?:cond\.\s*|cond\s+)", re.IGNORECASE), "Condomínio "),
    (re.compile(r"^(?:lot\.\s*|lot\s+)", re.IGNORECASE), "Loteamento "),
)

_RE_STA = re.compile(r"\bst[ªa]\.?\s+", re.IGNORECASE)
_RE_STO = re.compile(r"\bsto\.?\s+", re.IGNORECASE)
_RE_ST_FEM = re.compile(
    r"\bst\.?\s+(?=(?:cruz|marina|helena|maria|clara|paula|in[eê]s|b[aá]rbara|rita|terezinha|teresinha|cec[ií]lia|izabel|isabel|luzia|m[oô]nica)\b)",
    re.IGNORECASE,
)

_PREFIXOS_REDUNDANTES_BAIRRO = (
    re.compile(r"^condom[ií]nio\s+residencial\s+(?!e\s+comercial\b)", re.IGNORECASE),
    re.compile(r"^condom[ií]nio\s+", re.IGNORECASE),
    re.compile(r"^loteamento\s+residencial\s+(?!e\s+comercial\b)", re.IGNORECASE),
    re.compile(r"^loteamento\s+", re.IGNORECASE),
    re.compile(r"^conjunto\s+residencial\s+(?!e\s+comercial\b)", re.IGNORECASE),
    re.compile(r"^conjunto\s+habitacional\s+", re.IGNORECASE),
    re.compile(r"^bairro\s+(?:do|da|dos|das)\s+", re.IGNORECASE),
    re.compile(r"^bairro\s+", re.IGNORECASE),
)

_PALAVRAS_TIPO_LOCAL_SEM_RESIDENCIAL = (
    "parque ",
    "jardim ",
    "vila ",
    "bosque ",
    "chacaras ",
    "chacara ",
    "portal ",
    "recanto ",
    "altos ",
    "colinas ",
    "reserva ",
    "terras ",
    "mirante ",
    "ecopark ",
    "estancia ",
    "quinta ",
    "morada ",
    "sol ",
    "vista ",
    "nova ",
    "novo ",
    "monte ",
    "campo ",
)

_ARABICO_PARA_ROMANO = {"1": "I", "2": "II", "3": "III", "4": "IV", "5": "V", "6": "VI"}
_RE_DATA_OU_RODOVIA = re.compile(
    r"\b(?:br|km)\s*\d+|\b\d+\s+de\s+(?:janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b",
    re.IGNORECASE,
)
_RE_NUMERICO_OU_COORD = re.compile(r"^-?\d+(?:[.,]\d+)?$")
_RE_CEP = re.compile(r"^\d{5}-?\d{3}$")
_RE_AREA_RURAL = re.compile(r"^area\s+rural(?:\s+d[aeo]\s+.+)?$")


def _capitalizar_subtoken(sub: str, forcar_minuscula: bool) -> str:
    low = sub.lower()
    if low in ALGARISMOS_ROMANOS:
        return sub.upper()
    if low == "br":
        return "BR"
    if forcar_minuscula:
        return low
    if "'" in sub:
        partes_ap = sub.split("'", 1)
        return f"{partes_ap[0].capitalize()}'{partes_ap[1].capitalize()}"
    return sub.capitalize()


def _formatar_titulo_bairro(nome: str) -> str:
    palavras = nome.strip().split()
    resultado = []
    for idx, p in enumerate(palavras):
        if "-" in p:
            subpartes = p.split("-")
            formatadas = [_capitalizar_subtoken(sp, False) for sp in subpartes if sp]
            resultado.append("-".join(formatadas))
        else:
            p_lower = p.lower()
            eh_conectivo = idx > 0 and p_lower in PALAVRAS_MINUSCULAS
            resultado.append(_capitalizar_subtoken(p, eh_conectivo))
    return " ".join(resultado)


def normalizar_cidade(cidade: Optional[str]) -> str:
    texto = _limpar_texto_bruto(cidade)
    if not texto:
        return CIDADE_SJDR
    chave = _chave_comparacao(texto)
    if not chave:
        return CIDADE_SJDR
    if chave in CIDADES_CANONICAS:
        return CIDADES_CANONICAS[chave]

    parece_frase = len(texto) > 35 or any(f" {t} " in f" {chave} " for t in TERMOS_ANUNCIO_CIDADE)
    if parece_frase:
        for cid_key in sorted(CIDADES_CANONICAS.keys(), key=len, reverse=True):
            if re.search(rf"\b{re.escape(cid_key)}\b", chave):
                return CIDADES_CANONICAS[cid_key]
        return CIDADE_SJDR

    return _formatar_titulo_bairro(texto)


def _separar_sufixo_cidade_uf(bairro: str, cidade_atual: str) -> Tuple[str, str]:
    if "/" not in bairro:
        return bairro, cidade_atual

    antes_barra, depois_barra = bairro.rsplit("/", 1)
    uf_limpa = depois_barra.strip()
    if uf_limpa and (len(uf_limpa) != 2 or not uf_limpa.isalpha()):
        return bairro, cidade_atual

    sem_uf = antes_barra.strip()
    sem_uf_norm = _chave_comparacao(sem_uf)
    cidades_ordenadas = sorted(CIDADES_CANONICAS.keys(), key=len, reverse=True)

    for cid_key in cidades_ordenadas:
        if sem_uf_norm == cid_key or sem_uf_norm.endswith(f" {cid_key}"):
            nova_cidade = CIDADES_CANONICAS[cid_key]
            qtd_palavras_cid = len(cid_key.split())
            tokens_orig = sem_uf.replace("-", " ").split()
            if len(tokens_orig) > qtd_palavras_cid:
                partes = sem_uf.split()
                novo_bairro = " ".join(partes[:-qtd_palavras_cid]).strip()
            else:
                novo_bairro = BAIRRO_NAO_INFORMADO
            return novo_bairro, nova_cidade

    return sem_uf, cidade_atual


def _extrair_bairro_parenteses(bairro: str) -> str:
    if "(" not in bairro or not bairro.endswith(")"):
        return bairro

    parte_a, parte_b = bairro[:-1].split("(", 1)
    parte_a = parte_a.strip()
    parte_b = parte_b.strip()
    if not parte_a or not parte_b:
        return bairro

    key_a = _chave_comparacao(parte_a)
    key_b = _chave_comparacao(parte_b)

    if key_a == "vitoriano veloso" or key_b == "bichinho":
        return BAIRRO_BICHINHO
    if key_b in TERMOS_PARENTESES_IGNORAR:
        return parte_a
    if key_a in BAIRROS_MACRO_KEYS:
        return parte_b
    if key_b in BAIRROS_MACRO_KEYS or key_b in {"alto das aguas", "ilha do governador", "venda nova"}:
        return parte_a
    return parte_b


def _colapsar_palavras_duplicadas(texto: str) -> str:
    palavras = texto.split()
    if len(palavras) <= 1:
        return texto
    resultado = []
    chave_anterior = None
    for palavra in palavras:
        chave_atual = _chave_comparacao(palavra)
        if chave_atual and chave_atual == chave_anterior:
            continue
        resultado.append(palavra)
        chave_anterior = chave_atual
    return " ".join(resultado)


def _expandir_abreviacoes_bairro(bairro: str) -> str:
    texto = bairro.strip()
    for padrao, substituto in _ABREVIACOES_PREFIXO_BAIRRO:
        novo = padrao.sub(substituto, texto)
        if novo != texto:
            texto = novo
            break
    texto = _RE_STA.sub("Santa ", texto)
    texto = _RE_STO.sub("Santo ", texto)
    texto = _RE_ST_FEM.sub("Santa ", texto)
    return re.sub(r"\s+", " ", texto).strip()


def _remover_prefixo_redundante_bairro(bairro: str, chave_c: str, uf: str = "") -> str:
    texto = bairro.strip()
    chave_atual = _chave_comparacao(texto)
    if not chave_atual:
        return texto
    # Preserva nomes canônicos já mapeados (ex.: Residencial Lenheiro, Condomínio Tiradentes Ville)
    if obter_bairro_canonico(chave_atual, chave_c, uf):
        return texto
    if chave_atual == "bairro rural":
        return BAIRRO_ZONA_RURAL

    for _ in range(3):
        if obter_bairro_canonico(chave_atual, chave_c, uf):
            return texto
        alterado = False
        for padrao in _PREFIXOS_REDUNDANTES_BAIRRO:
            candidato = padrao.sub("", texto).strip(" ?!;:.,-/")
            if candidato != texto:
                chave_cand = _chave_comparacao(candidato)
                if len(chave_cand) >= 3:
                    texto = candidato
                    chave_atual = chave_cand
                    alterado = True
                break
        if not alterado:
            break

    if re.match(r"^residencial\s+", texto, flags=re.IGNORECASE):
        candidato = re.sub(r"^residencial\s+", "", texto, flags=re.IGNORECASE).strip(" ?!;:.,-/")
        chave_cand = _chave_comparacao(candidato)
        if len(chave_cand) >= 3 and chave_cand.startswith(_PALAVRAS_TIPO_LOCAL_SEM_RESIDENCIAL):
            if not obter_bairro_canonico(chave_atual, chave_c, uf):
                texto = candidato

    return texto


def _padronizar_algarismo_final(bairro: str) -> str:
    palavras = bairro.split()
    if len(palavras) < 3:
        return bairro
    ultimo = palavras[-1]
    if ultimo not in _ARABICO_PARA_ROMANO:
        return bairro
    chave_completa = _chave_comparacao(bairro)
    if _RE_DATA_OU_RODOVIA.search(chave_completa):
        return bairro
    palavras[-1] = _ARABICO_PARA_ROMANO[ultimo]
    return " ".join(palavras)


def _eh_bairro_descricao_invalida(bairro: str, chave_b: str, chave_c: str = "", uf: str = "") -> bool:
    if len(bairro) > 50:
        return True
    canonico = obter_bairro_canonico(chave_b, chave_c, uf)
    if not canonico:
        if any(chave_b.startswith(p) for p in PREFIXOS_NAO_BAIRRO):
            return True
        if re.match(r"^br\s*\d", chave_b):
            return True
        if PADROES_EDIFICIO_LANCAMENTO.search(chave_b):
            return True
    padded = f" {chave_b} "
    return any(termo in padded for termo in TERMOS_BAIRRO_DESCRICAO)


def _extrair_bairro_de_descricao(chave_b: str, chave_c: str = "", uf: str = "") -> Optional[str]:
    mapas = []
    if chave_c and chave_c in BAIRROS_POR_CIDADE:
        mapas.append(BAIRROS_POR_CIDADE[chave_c])
    uf_norm = (uf or "").strip().upper()
    if uf_norm == "MG":
        mapas.extend([BAIRROS_MG_COMUNS, BAIRROS_GLOBAIS])
    elif uf_norm == "SP":
        mapas.extend([BAIRROS_SP_COMUNS, BAIRROS_GLOBAIS])
    elif uf_norm:
        mapas.append(BAIRROS_GLOBAIS)
    else:
        mapas.append(BAIRROS_CANONICOS)

    for mapa in mapas:
        chaves_candidatas = sorted(
            (k for k in mapa if len(k) >= 6),
            key=len,
            reverse=True,
        )
        for k in chaves_candidatas:
            if re.search(rf"\b{re.escape(k)}\b", chave_b):
                return mapa[k]
    return None


def _finalizar_nome_bairro(bairro: str, chave_b: str, chave_c: str = "", uf: str = "") -> str:
    canonico = obter_bairro_canonico(chave_b, chave_c, uf)
    if canonico:
        return canonico
    return _formatar_titulo_bairro(bairro)


BAIRROS_TIRADENTES = {
    "César de Pina",
    "Águas Santas",
    "Candonga",
    "Bichinho",
    "Elvas",
    "Cuiabá",
    "Mococa",
    "Capote",
    "Recanto da Serra",
    "Caixa D'Água",
}


def _corrigir_casos_especiais_cidade(
    bairro: str,
    cidade: str,
    logradouro_raw: Optional[str],
) -> Tuple[str, str, Optional[Tuple[str, str]]]:
    chave_c = _chave_comparacao(cidade)
    chave_b = _chave_comparacao(bairro)

    if chave_c == "cuiaba" and chave_b == "sao joao del rei":
        log_key = _chave_comparacao(logradouro_raw or "")
        bairro_corr = "Bonfim" if "bonfim" in log_key else BAIRRO_NAO_INFORMADO
        return bairro, cidade, (bairro_corr, CIDADE_SJDR)

    if chave_c in {"minas gerais", "mg"}:
        if chave_b in CIDADES_CANONICAS:
            return bairro, cidade, (BAIRRO_NAO_INFORMADO, CIDADES_CANONICAS[chave_b])
        return bairro, CIDADE_SJDR, None

    if chave_c == "vila belizario":
        return bairro, cidade, ("Vila Belizário", CIDADE_SJDR)

    if chave_c == "elvas":
        bairro_corr = "Elvas" if (not bairro or _eh_bairro_descricao_invalida(bairro, chave_b)) else bairro
        return bairro_corr, CIDADE_TIRADENTES, None

    if chave_c == "sao joao del rei":
        cidades_no_bairro = {
            "tiradentes",
            "santa cruz de minas",
            "resende costa",
            "ouro preto",
            "prados",
            "barroso",
            "ritapolis",
            "coronel xavier chaves",
            "lagoa dourada",
            "nazareno",
            "sao tiago",
            "barbacena",
        }
        if chave_b in cidades_no_bairro:
            return bairro, cidade, (BAIRRO_NAO_INFORMADO, CIDADES_CANONICAS[chave_b])
        if chave_b == "belvedere" and "vila belizario" in _chave_comparacao(logradouro_raw or ""):
            return bairro, cidade, ("Vila Belizário", CIDADE_SJDR)

    if chave_c not in CIDADES_CANONICAS and obter_bairro_canonico(chave_c) and (
        not bairro or chave_b in BAIRROS_INVALIDOS or chave_b == chave_c
    ):
        bairro_real = obter_bairro_canonico(chave_c)
        if bairro_real in BAIRROS_TIRADENTES:
            cidade_real = CIDADE_TIRADENTES
        elif chave_c == "sao francisco xavier":
            cidade_real = "São José dos Campos"
        else:
            cidade_real = CIDADE_SJDR
        return bairro_real, cidade_real, (bairro_real, cidade_real)

    return bairro, cidade, None


def _eh_chave_bairro_rejeitada(bairro: str, chave_b: str, chave_c: str) -> bool:
    if not chave_b or len(chave_b) <= 2 or chave_b in BAIRROS_INVALIDOS or chave_b == chave_c:
        return True
    if chave_c and chave_b in BAIRROS_INVALIDOS_POR_CIDADE.get(chave_c, set()):
        return True
    if _RE_NUMERICO_OU_COORD.match(bairro.strip()) or _RE_CEP.match(bairro.strip()):
        return True
    if chave_b.replace(" ", "").isdigit():
        return True
    return False


def normalizar_localizacao(
    bairro_raw: Optional[str],
    cidade_raw: Optional[str],
    logradouro_raw: Optional[str] = None,
) -> Tuple[str, str]:
    """
    Normaliza o par (bairro, cidade), corrigindo sufixos '/ MG', inversões cidade/bairro,
    sub-bairros entre parênteses, abreviações, prefixos redundantes, palavras duplicadas,
    entidades HTML e variações de grafia/acentuação.
    """
    cidade_limpa = _limpar_texto_bruto(cidade_raw)
    cidade = normalizar_cidade(cidade_limpa)
    bairro = _limpar_texto_bruto(bairro_raw)

    bairro, cidade, retorno_direto = _corrigir_casos_especiais_cidade(
        bairro, cidade, logradouro_raw
    )
    if retorno_direto is not None:
        return retorno_direto

    bairro, cidade = _separar_sufixo_cidade_uf(bairro, cidade)
    bairro = bairro.replace("\\'", "'").replace("`", "'")
    bairro = re.sub(r"_+", " ", bairro)
    bairro = re.sub(r"\s+", " ", bairro).strip(" ?!;:.,-/")
    if not bairro:
        return BAIRRO_NAO_INFORMADO, cidade

    bairro = _extrair_bairro_parenteses(bairro).strip(" ?!;:.,-/")
    bairro = _colapsar_palavras_duplicadas(bairro)
    chave_b = _chave_comparacao(bairro)
    chave_c = _chave_comparacao(cidade)
    uf = inferir_estado_cidade(cidade)

    if _eh_chave_bairro_rejeitada(bairro, chave_b, chave_c):
        return BAIRRO_NAO_INFORMADO, cidade

    if _RE_AREA_RURAL.match(chave_b):
        return BAIRRO_ZONA_RURAL, cidade

    canonico_direto = obter_bairro_canonico(chave_b, chave_c, uf)
    if canonico_direto:
        bairro_final = canonico_direto
    else:
        bairro = _expandir_abreviacoes_bairro(bairro)
        bairro = _remover_prefixo_redundante_bairro(bairro, chave_c, uf)
        bairro = _padronizar_algarismo_final(bairro)
        chave_b = _chave_comparacao(bairro)

        if _eh_chave_bairro_rejeitada(bairro, chave_b, chave_c):
            return BAIRRO_NAO_INFORMADO, cidade

        if _eh_bairro_descricao_invalida(bairro, chave_b, chave_c, uf):
            extraido = _extrair_bairro_de_descricao(chave_b, chave_c, uf)
            if not extraido:
                return BAIRRO_NAO_INFORMADO, cidade
            bairro_final = extraido
        else:
            bairro_final = _finalizar_nome_bairro(bairro, chave_b, chave_c, uf)

    if not cidade_limpa and bairro_final in {"César de Pina", "Águas Santas", "Candonga"}:
        cidade = CIDADE_TIRADENTES

    return bairro_final, cidade


def normalizar_bairro(bairro_raw: Optional[str], cidade_raw: Optional[str] = None) -> str:
    """
    Normaliza o nome do bairro utilizando as regras canônicas de localização.
    """
    bairro_norm, _ = normalizar_localizacao(bairro_raw, cidade_raw)
    return bairro_norm


SUBTIPOS_PADRONIZADOS = {
    "Casa de condomínio": "Casa de Condomínio",
    "Casa em condomínio": "Casa de Condomínio",
    "Casa em Condomínio": "Casa de Condomínio",
    "Casa de vila": "Casa de Vila",
    "Casa térrea": "Casa Térrea",
    "Duplex/triplex": "Duplex/Triplex",
    "Sítios e chácaras": SUBTIPO_SITIO,
    "Galpão": SUBTIPO_GALPAO,
    "Galpão / Barracão": SUBTIPO_GALPAO,
    "Galpão/Depósito/Armazém": SUBTIPO_GALPAO,
    "Armazém": SUBTIPO_GALPAO,
    "Conjunto comercial": SUBTIPO_SALA_COMERCIAL,
    "Conjunto Comercial": SUBTIPO_SALA_COMERCIAL,
    "Salas Comerciais": SUBTIPO_SALA_COMERCIAL,
    "Sala": SUBTIPO_SALA_COMERCIAL,
    "Salao": "Salão Comercial",
    "Salão": "Salão Comercial",
    "Loja/Salão": "Loja",
    "Ponto": SUBTIPO_PONTO_COMERCIAL,
    "Imovel Comercial": SUBTIPO_PONTO_COMERCIAL,
    "Imóvel Comercial": SUBTIPO_PONTO_COMERCIAL,
    "Imóvel comercial": SUBTIPO_PONTO_COMERCIAL,
    "Prédio comercial": "Prédio Comercial",
    "Area": "Área",
    "Kit Net": "Kitnet",
}

SUBTIPOS_RURAIS_MAP = {
    "sitio": SUBTIPO_SITIO,
    "chacara": "Chácara",
    "fazenda": "Fazenda",
    "sitios e chacaras": SUBTIPO_SITIO,
}

TIPOS_COMERCIAIS_KEYS = {
    "comercio",
    "comercial",
    "comercio e industria",
    CHAVE_PONTO_COMERCIAL,
    "ponto",
    "sala comercial",
    "salao",
    "salao comercial",
    "galpao",
    "galpao deposito",
    "armazem",
    "barracao",
    "loja",
    "predio",
    "predio comercial",
    "imovel comercial",
    "casa comercial",
    "pousada",
    "temporada",
}

REGRAS_TITULO_EXATAS = [
    (("kitnet", "conjugado"), "Kitnet", "Kitnet"),
    (("cobertura",), "Apartamento", "Cobertura"),
    (("loft",), "Apartamento", "Loft"),
    (("studio", "flat"), "Apartamento", "Studio"),
    (("sitio",), "Rural", SUBTIPO_SITIO),
    (("fazenda",), "Rural", "Fazenda"),
    (("chacara",), "Rural", "Chácara"),
    (("galpao", "deposito"), "Comercial", SUBTIPO_GALPAO),
    (("pousada",), "Comercial", "Pousada"),
    (("hotel",), "Comercial", "Hotel"),
    (("loja",), "Comercial", "Loja"),
    (("sala", "escritorio", "consultorio"), "Comercial", SUBTIPO_SALA_COMERCIAL),
]


def _normalizar_subtipo_inicial(subtipo_raw: Optional[str]) -> Optional[str]:
    if not subtipo_raw:
        return None
    subtipo_str = str(subtipo_raw).strip()
    if subtipo_str.lower() in {"none", "null", ""}:
        return None
    return SUBTIPOS_PADRONIZADOS.get(subtipo_str, subtipo_str)


def _classificar_comercial(tk: str, subtipo_str: Optional[str]) -> Tuple[str, Optional[str]]:
    defaults = {
        CHAVE_PONTO_COMERCIAL: SUBTIPO_PONTO_COMERCIAL,
        "ponto": SUBTIPO_PONTO_COMERCIAL,
        "imovel comercial": SUBTIPO_PONTO_COMERCIAL,
        "sala comercial": SUBTIPO_SALA_COMERCIAL,
        "salao": "Salão Comercial",
        "salao comercial": "Salão Comercial",
        "galpao": SUBTIPO_GALPAO,
        "armazem": SUBTIPO_GALPAO,
        "barracao": SUBTIPO_GALPAO,
        "loja": "Loja",
        "predio": "Prédio",
        "predio comercial": "Prédio Comercial",
        "casa comercial": "Casa Comercial",
    }
    if (not subtipo_str or subtipo_str == SUBTIPO_PADRAO) and tk in defaults:
        return "Comercial", defaults[tk]
    if tk in {"pousada", "temporada"} and (not subtipo_str or subtipo_str == SUBTIPO_PADRAO):
        return "Comercial", "Pousada"
    return "Comercial", subtipo_str


def _obter_subtipo_padrao_ou(subtipo_str: Optional[str], substituto: str) -> str:
    if not subtipo_str or subtipo_str == SUBTIPO_PADRAO:
        return substituto
    return subtipo_str


def _classificar_por_subtipo_prioritario(
    tk: str, sk: str, subtipo_str: Optional[str]
) -> Optional[Tuple[str, Optional[str]]]:
    if sk in {"kitnet", "kit net"} or tk in {"kitnet", "kit net"}:
        return "Kitnet", "Kitnet"
    if sk in SUBTIPOS_RURAIS_MAP:
        return "Rural", SUBTIPOS_RURAIS_MAP[sk]
    if sk in {"lote", "lote de condominio", "terreno", "area"}:
        padrao_terreno = "Área" if sk == "area" else ("Lote" if tk == "lote" else "Terreno")
        return "Terreno", subtipo_str or padrao_terreno
    if sk in TIPOS_COMERCIAIS_KEYS:
        return _classificar_comercial(sk, subtipo_str)
    return None


def _classificar_por_tipo_direto(
    tk: str, sk: str, subtipo_str: Optional[str]
) -> Optional[Tuple[str, Optional[str]]]:
    por_subtipo = _classificar_por_subtipo_prioritario(tk, sk, subtipo_str)
    if por_subtipo is not None:
        return por_subtipo
    if tk in {"casa", "chale", "sobrado", "casa em condominio", "casa de condominio", "casa de vila", "edicula"}:
        sub = _obter_subtipo_padrao_ou(subtipo_str, "Chalé") if tk == "chale" else subtipo_str
        return "Casa", sub
    if tk == "apartamento":
        sub = SUBTIPO_PADRAO if subtipo_str == "Apartamento" else subtipo_str
        return "Apartamento", sub
    if tk in {"lote", "terreno", "area", "terrenos sitios e fazendas"}:
        padrao_t = "Área" if tk == "area" else ("Lote" if tk == "lote" else "Terreno")
        sub = _obter_subtipo_padrao_ou(subtipo_str, padrao_t)
        return "Terreno", sub
    if tk in TIPOS_COMERCIAIS_KEYS:
        return _classificar_comercial(tk, subtipo_str)
    if tk in {"rural", "sitio", "chacara", "fazenda"}:
        return "Rural", subtipo_str or SUBTIPO_SITIO
    return None


def _inferir_por_titulo(tit_k: str, subtipo_str: Optional[str]) -> Tuple[str, Optional[str]]:
    for termos, tipo_dest, subtipo_dest in REGRAS_TITULO_EXATAS:
        if any(t in tit_k for t in termos):
            return tipo_dest, subtipo_dest

    if "apartamento" in tit_k or "apto" in tit_k:
        return "Apartamento", subtipo_str or SUBTIPO_PADRAO
    if any(t in tit_k for t in (CHAVE_PONTO_COMERCIAL, "comercial", "predio")):
        return "Comercial", subtipo_str or SUBTIPO_PONTO_COMERCIAL
    if "lote" in tit_k or "terreno" in tit_k:
        return "Terreno", "Lote" if "lote" in tit_k else "Terreno"

    return "Casa", subtipo_str or SUBTIPO_PADRAO


def normalizar_tipo_e_subtipo(
    tipo_raw: Optional[str],
    subtipo_raw: Optional[str] = None,
    titulo_raw: Optional[str] = None,
) -> Tuple[str, Optional[str]]:
    """
    Normaliza `tipo` nas categorias principais (Casa, Apartamento, Terreno, Comercial, Rural, Kitnet)
    preservando e enriquecendo o detalhe em `subtipo`.
    """
    subtipo_str = _normalizar_subtipo_inicial(_limpar_texto_bruto(subtipo_raw) or None)
    tk = _chave_comparacao(_limpar_texto_bruto(tipo_raw))
    sk = _chave_comparacao(subtipo_str or "")
    tit_k = _chave_comparacao(_limpar_texto_bruto(titulo_raw))

    direto = _classificar_por_tipo_direto(tk, sk, subtipo_str)
    if direto is not None:
        return direto

    return _inferir_por_titulo(tit_k, subtipo_str)


def _converter_int_positivo(valor: Any) -> int:
    try:
        return max(0, int(valor or 0))
    except (ValueError, TypeError):
        return 0


def _converter_float_positivo(valor: Any) -> float:
    try:
        return max(0.0, float(valor or 0.0))
    except (ValueError, TypeError):
        return 0.0


def _sanitizar_campos_numericos(item: Dict[str, Any], extras: Dict[str, Any]) -> None:
    for campo_int in ("quartos", "banheiros", "vagas"):
        item[campo_int] = _converter_int_positivo(item.get(campo_int))
    for campo_ext_int in ("suites", "salas"):
        extras[campo_ext_int] = _converter_int_positivo(extras.get(campo_ext_int))
    for campo_float in ("preco", "area_util", "area_total"):
        item[campo_float] = _converter_float_positivo(item.get(campo_float))


def normalizar_imovel(item: Dict[str, Any]) -> Dict[str, Any]:
    """
    Normaliza um dicionário de imóvel in-place e o retorna.
    """
    if not isinstance(item, dict):
        return item

    extras = item.get("extras")
    if not isinstance(extras, dict):
        extras = {}
        item["extras"] = extras

    bairro_norm, cidade_norm = normalizar_localizacao(
        item.get("bairro"),
        item.get("cidade"),
        extras.get("logradouro"),
    )
    item["bairro"] = bairro_norm
    item["cidade"] = cidade_norm

    estado_norm = inferir_estado_cidade(cidade_norm, item.get("estado") or extras.get("estado"))
    if estado_norm:
        item["estado"] = estado_norm
        extras["estado"] = estado_norm

    tipo_norm, subtipo_norm = normalizar_tipo_e_subtipo(
        item.get("tipo"),
        extras.get("subtipo"),
        item.get("titulo"),
    )
    item["tipo"] = tipo_norm
    if subtipo_norm:
        extras["subtipo"] = subtipo_norm

    if item.get("modalidade"):
        item["modalidade"] = str(item["modalidade"]).strip().upper()

    fotos_raw = item.get("fotos")
    if isinstance(fotos_raw, list):
        fotos_norm = []
        fotos_vistas = set()
        for f in fotos_raw:
            if not f:
                continue
            url_norm = normalizar_url_foto(f)
            if url_norm and url_norm not in fotos_vistas:
                fotos_vistas.add(url_norm)
                fotos_norm.append(url_norm)
            if len(fotos_norm) >= MAX_FOTOS_IMOVEL:
                break
        item["fotos"] = fotos_norm

    if item.get("imobiliaria") == "Terra dos Imóveis":
        item["link"] = normalizar_link_terra_dos_imoveis(item)

    _sanitizar_campos_numericos(item, extras)

    titulo = _limpar_texto_bruto(item.get("titulo"))
    if not titulo or "undefined" in titulo.lower() or "em não informado" in titulo.lower() or "em nao informado" in titulo.lower():
        partes_loc = [p for p in [bairro_norm if bairro_norm != BAIRRO_NAO_INFORMADO else None, cidade_norm] if p]
        loc_str = " - ".join(partes_loc)
        item["titulo"] = f"{tipo_norm} em {loc_str}" if loc_str else tipo_norm
    else:
        item["titulo"] = titulo

    return item
