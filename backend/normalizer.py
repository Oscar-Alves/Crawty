import html
import re
import unicodedata
from typing import Dict, Any, Tuple, Optional
try:
    from foto_utils import normalizar_url_foto, normalizar_link_terra_dos_imoveis
except ImportError:
    from backend.foto_utils import normalizar_url_foto, normalizar_link_terra_dos_imoveis

MAX_FOTOS_IMOVEL = 10
CIDADE_SJDR = "São João del Rei"
CIDADE_TREMEMBE = "Tremembé"
CIDADE_TIRADENTES = "Tiradentes"
BAIRRO_NAO_INFORMADO = "Não Informado"
BAIRRO_COLINAS_DEL_REY = "Colinas Del Rey"
BAIRRO_VILA_NS_FATIMA = "Vila Nossa Senhora de Fátima"
BAIRRO_JARDIM_COLONIA = "Jardim Colônia"
BAIRRO_RESIDENCIAL_LENHEIRO = "Residencial Lenheiro"
BAIRRO_MONTE_VERDE = "Monte Verde"
BAIRRO_ZONA_RURAL = "Zona Rural"
BAIRRO_RECANTO_DA_SERRA = "Recanto da Serra"
BAIRRO_CAIXA_DAGUA = "Caixa D'Água"
BAIRRO_BICHINHO = "Bichinho"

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

# Mapeamento direto de variações de bairro (chave normalizada -> Nome Canônico)
BAIRROS_CANONICOS = {
    # São João del Rei e Região
    "matozinhos": "Matosinhos",
    "matosinhos": "Matosinhos",
    "colonia do marcal": "Colônia do Marçal",
    "fabricas": "Fábricas",
    "fabrica": "Fábricas",
    "bonfim": "Bonfim",
    "centro": "Centro",
    "tejuco": "Tejuco",
    "pio xii": "Pio XII",
    "dom bosco": "Dom Bosco",
    "dom bosco vila dom helvecio": "Dom Bosco",
    "vila belizario": "Vila Belizário",
    "vila belisario": "Vila Belizário",
    "cidade verde": "Cidade Verde",
    "solar da serra": "Solar da Serra",
    "bom pastor": "Bom Pastor",
    "jardim das acacias": "Jardim das Acácias",
    "novo horizonte": "Novo Horizonte",
    "sao caetano": "São Caetano",
    "residencial sao caetano": "São Caetano",
    "parque real": "Parque Real",
    "vila marchetti": "Vila Marchetti",
    "portal vila rica": "Portal Vila Rica",
    "vila rica": "Portal Vila Rica",
    "sao judas tadeu": "São Judas Tadeu",
    "vila tiradentes": "Vila Tiradentes",
    "vila tiradentes agua limpa": "Vila Tiradentes",
    "cidade universitaria": "Cidade Universitária",
    "vila brasil": "Vila Brasil",
    "caieiras": "Caieiras",
    "caieira": "Caieiras",
    "guarda mor": "Guarda-Mor",
    "gurdar mor": "Guarda-Mor",
    "colinas del rey": BAIRRO_COLINAS_DEL_REY,
    "colinas del rei": BAIRRO_COLINAS_DEL_REY,
    "condominio colinas del rey": BAIRRO_COLINAS_DEL_REY,
    "colinas": BAIRRO_COLINAS_DEL_REY,
    "colinas dos inconfidentes": "Colinas dos Inconfidentes",
    "bela vista": "Bela Vista",
    "vista da serra": "Vista da Serra",
    "campana del vento": "Campana Del Vento",
    "condominio campana del vento": "Campana Del Vento",
    "segredo": "Segredo",
    "sao jose operario": "São José Operário",
    "vila santa terezinha": "Vila Santa Terezinha",
    "cidade nova": "Cidade Nova",
    "carmindo": "Carmindo",
    "loteamento do carmindo": "Carmindo",
    "recreio das alterosas": "Recreio das Alterosas",
    "vila nossa senhora de fatima": BAIRRO_VILA_NS_FATIMA,
    "vila nossa senhora fatima": BAIRRO_VILA_NS_FATIMA,
    "vila jardim nossa senhora de fatima": BAIRRO_VILA_NS_FATIMA,
    "alto das aguas": "Alto das Águas",
    "senhor dos montes": "Senhor dos Montes",
    "rio das mortes": "Rio das Mortes",
    "vila sao paulo": "Vila São Paulo",
    "vila joao lombardi": "Vila João Lombardi",
    "vila joao lombard": "Vila João Lombardi",
    "jardim colonia": BAIRRO_JARDIM_COLONIA,
    "jardim coloniais": BAIRRO_JARDIM_COLONIA,
    "condominio jardins coloniais numero 44": BAIRRO_JARDIM_COLONIA,
    "rio acima": "Rio Acima",
    "jardim paulo campos": "Jardim Paulo Campos",
    "corrego do andre": "Córrego do André",
    "vila jardim sao jose": "Vila Jardim São José",
    "jardins da serra": "Jardins da Serra",
    "alto das merces": "Alto das Mercês",
    "nascente do sol": "Nascente do Sol",
    "residencial lenheiro": BAIRRO_RESIDENCIAL_LENHEIRO,
    "residencial lenheiros": BAIRRO_RESIDENCIAL_LENHEIRO,
    "lenheiros": BAIRRO_RESIDENCIAL_LENHEIRO,
    "jardim aeroporto": "Jardim Aeroporto",
    "residencial jardim aeroporto": "Jardim Aeroporto",
    "parque sao joao del rey": "Parque São João del Rei",
    "parque sao joao del rei": "Parque São João del Rei",
    "vila santo antonio": "Vila Santo Antônio",
    "parque bela vista": "Parque Bela Vista",
    "jardim central": "Jardim Central",
    "alto do maquine": "Alto do Maquiné",
    "residencial maquine": "Alto do Maquiné",
    "colonia do bengo": "Colônia do Bengo",
    "cohab": "Cohab",
    "coahbe": "Cohab",
    "girassol": "Girassol",
    "girasol": "Girassol",
    "residencial girassol": "Girassol",
    "sao francisco": "São Francisco",
    "vila sao vicente": "Vila São Vicente",
    "vila maria": "Vila Maria",
    "colonia do giarola": "Colônia do Giarola",
    "varzea do faria": "Várzea do Faria",
    "vila do carmo": "Vila do Carmo",
    "monte verde": BAIRRO_MONTE_VERDE,
    "condominio monte verde": BAIRRO_MONTE_VERDE,
    "cond monte verde": BAIRRO_MONTE_VERDE,
    "nova colonia": "Nova Colônia",
    "vila del rei": "Vila Del Rei",
    "villa del rei colonia do marcal": "Vila Del Rei",
    "aguas ferreas": "Águas Férreas",
    "agua limpa": "Água Limpa",
    "araca": "Araçá",
    "caquende": "Caquende",
    "zona rural": BAIRRO_ZONA_RURAL,
    "area rural": BAIRRO_ZONA_RURAL,
    "area rural de sao joao del rei": BAIRRO_ZONA_RURAL,
    "rosa mistica": "Rosa Mística",
    "bom clima": "Bom Clima",
    "porto real": "Porto Real",
    # Tiradentes / Prados / Região
    "aguas santas": "Águas Santas",
    "cesar de pina": "César de Pina",
    "cuiaba": "Cuiabá",
    "cuiba": "Cuiabá",
    "terra dos cuiabas": "Terra dos Cuiabás",
    "condominio terra dos cuiabas": "Terra dos Cuiabás",
    "alto dos cuiabas": "Alto dos Cuiabás",
    "condominio alto dos cuiabas": "Alto dos Cuiabás",
    "condominio tiradentes ville": "Condomínio Tiradentes Ville",
    "recanto da serra": BAIRRO_RECANTO_DA_SERRA,
    "condominio recanto da serra": BAIRRO_RECANTO_DA_SERRA,
    "condominio recanto serra": BAIRRO_RECANTO_DA_SERRA,
    "residencial recanto da serra": BAIRRO_RECANTO_DA_SERRA,
    "elvas": "Elvas",
    "elvas emboabas": "Elvas",
    "candonga": "Candonga",
    "candonga da serra": "Candonga",
    "candonga da serrra": "Candonga",
    "cascalho": "Cascalho",
    "santissima trindade": "Santíssima Trindade",
    "santissima": "Santíssima Trindade",
    "caixa d agua": BAIRRO_CAIXA_DAGUA,
    "caixa d agua z rural": BAIRRO_CAIXA_DAGUA,
    "caixa d agua da esperanca": BAIRRO_CAIXA_DAGUA,
    "mococa": "Mococa",
    "capote": "Capote",
    "estacao": "Estação",
    "estacao de": "Estação",
    "varzea de baixo": "Várzea de Baixo",
    "alto da torre": "Alto da Torre",
    "pau de angu": "Pau de Angu",
    "pau de oleo": "Pau de Óleo",
    "guiaba": "Guiaba",
    "pacu": "Pacu",
    "bichinho": BAIRRO_BICHINHO,
    "vitoriano veloso": BAIRRO_BICHINHO,
    "vitoriano veloso bichinho": BAIRRO_BICHINHO,
    "pinheiro chagas": "Pinheiro Chagas",
    "pitangueiras": "Pitangueiras",
    "jardim dos arvoredos": "Jardim dos Arvoredos",
    "jardim dos arvoreiros": "Jardim dos Arvoredos",
    # Outros locais da região
    "colonia rodrigo silva": "Colônia Rodrigo Silva",
    "santa tereza i": "Santa Tereza I",
    "santa tereza ii": "Santa Tereza II",
    "boa morte": "Boa Morte",
    "sao jose": "São José",
    "sao sebastiao": "São Sebastião",
    "campolide": "Campolide",
    "caicaras": "Caiçaras",
    "funcionarios": "Funcionários",
    "grogoto": "Grogotó",
    "ipanema": "Ipanema",
    "santa cecilia": "Santa Cecília",
    "chacaras marino ceolin": "Chácaras Marino Ceolin",
    "sao geraldo": "São Geraldo",
    "monte mario": "Monte Mário",
    "serra verde": "Serra Verde",
    "sao jorge": "São Jorge",
    "caminho novo": "Caminho Novo",
    "chacaras das andorinhas": "Chácaras das Andorinhas",
    "diniz ii": "Diniz II",
    "pontilhao": "Pontilhão",
    "fatima": "Fátima",
    "ibiapaba": "Ibiapaba",
    "santo antonio": "Santo Antônio",
    "mansoes": "Mansões",
    "faria": "Faria",
    "jardim": "Jardim",
    "nova cidade": "Nova Cidade",
    "belvedere": "Belvedere",
    "roman": "Roman",
    "boa vista": "Boa Vista",
    "carmo": "Carmo",
    "passarinhos": "Passarinhos",
    "pinheiro grosso": "Pinheiro Grosso",
    "vilela": "Vilela",
    "dr sa fortes": "Dr. Sá Fortes",
    "sa fortes": "Dr. Sá Fortes",
    "dr jose guimaraes": "Dr. José Guimarães",
    "irmaos pinto": "Irmãos Pinto",
    "jardim bandeirantes": "Jardim Bandeirantes",
    "joaquim gabriel de souza": "Joaquim Gabriel de Souza",
    "nova barroso": "Nova Barroso",
    "rosario": "Rosário",
    "genesio gracano": "Genésio Graçano",
    "eldorado": "Eldorado",
    "el dourado": "Eldorado",
    "balneario riviera real": "Balneário Riviera Real",
    "represa de camargos": "Represa de Camargos",
    "repressa de camargos": "Represa de Camargos",
    "engenho de serra": "Engenho de Serra",
    "engenho de serra sao sebastiao da vitoria": "Engenho de Serra",
    "varzea": "Várzea",
    "sao dimas": "São Dimas",
    "bananal": "Bananal",
    "estiva": "Estiva",
    "invejosa": "Invejosa",
    "tremenbe": CIDADE_TREMEMBE,
    "tremembe": CIDADE_TREMEMBE,
    "parque dos bandeirantes 2": "Parque dos Bandeirantes II",
    "residencial parque dos bandeirantes ii": "Parque dos Bandeirantes II",
    "residencial parque dos bandeirantes": "Parque dos Bandeirantes",
    "povoado sao caetano": "Povoado de São Caetano",
    "nossa senhora da penha": "Nossa Senhora da Penha",
    "terras de oyama": "Terras de Oyama",
    "condominio morada do sol": "Condomínio Morada do Sol",
    "loteamento balneario da capela": "Loteamento Balneário da Capela",
    "loteamento residencial colinas": "Loteamento Residencial Colinas",
    # Padronizações adicionais e correções de variações recorrentes
    "pio xll": "Pio XII",
    "bomfim": "Bonfim",
    "caeira": "Caieiras",
    "caeiras": "Caieiras",
    "tijuco": "Tejuco",
    "campana dell vento": "Campana Del Vento",
    "campanas del vento": "Campana Del Vento",
    "colonia": "Colônia do Marçal",
    "vila santa teresinha": "Vila Santa Terezinha",
    "villa del rei": "Vila Del Rei",
    "villa tiradentes": "Vila Tiradentes",
    "varzea de faria": "Várzea do Faria",
    "parque real bonfim": "Parque Real",
    "condominio recanto da serra colonia": BAIRRO_RECANTO_DA_SERRA,
    "condominio colinas dos inconfidentes": "Colinas dos Inconfidentes",
    "cond terra dos cuiabas": "Terra dos Cuiabás",
    "condominio dos cuiabas": "Terra dos Cuiabás",
    "cond maria barbosa": "Condomínio Maria Barbosa",
    "alto de fatima": "Alto de Fátima",
    "vila fatima": "Vila Fátima",
    "n sra conceicao": "Nossa Senhora da Conceição",
    "jose operario": "São José Operário",
    "jardins coloniais": BAIRRO_JARDIM_COLONIA,
    "jardim da serra": "Jardins da Serra",
    "loteamento cidade universitaria": "Cidade Universitária",
    "loteamento jardim das acacias": "Jardim das Acácias",
    "loteamento nova colonia": "Nova Colônia",
    "residencial nova colonia": "Nova Colônia",
    "loteamento novo horizonte": "Novo Horizonte",
    "loteamento parque bela vista": "Parque Bela Vista",
    "loteamento sao martinho": "São Martinho",
    "residencial sao martinho colonia do marcal": "São Martinho",
    "loteamento vicentini": "Residencial Vicentini",
    "loteamento vista da serra": "Vista da Serra",
    "residencial vista da serra": "Vista da Serra",
    "loteamento quinta barroca": "Quinta Barroca",
    "loteamento passaredo": "Residencial Passaredo",
    "residencial parque dos ipes": "Parque dos Ipês",
    "parque dos ipes": "Parque dos Ipês",
    "parque dos bandeirantes 1": "Parque dos Bandeirantes I",
    "residencial bandeirantes ii": "Parque dos Bandeirantes II",
    "residencial mirante tiradentes": "Residencial Mirante de Tiradentes",
    "park sao joao": "Parque São João del Rei",
    "distrito caburu": "Caburu",
    "distrito emboabas": "Emboabas",
    "distrito do elvas": "Elvas",
    "distrito do rio das mortes": "Rio das Mortes",
    "distrito das pitangueiras": "Pitangueiras",
    "estacao de tiradentes": "Estação",
    "vitoriano velozo": BAIRRO_BICHINHO,
    "restiga de baixo": "Restinga de Baixo",
    "povaodo empaca viagem": "Povoado Empaca Viagem",
    "empaca viagem": "Povoado Empaca Viagem",
    "povoado januario": "Povoado do Januário",
    "januario": "Povoado do Januário",
    "povoado do canela": "Canela",
    "morro dos ventos bairro parque": "Morro dos Ventos",
    "morro do capote": "Capote",
    "recanto da pedras": "Recanto das Pedras",
    "capao do embira zona rural": "Capão do Embira",
    "gloria": "Glória",
    "cassia": "Cássia",
    "curral novo": "Curral Novo de Minas",
    "alto da aguas": "Alto das Águas",
    "c marcal": "Colônia do Marçal",
    "colonia do marcal carmindo": "Carmindo",
    "colonia jose teodoro": "Colônia do Marçal",
    "bona vitta": "Colônia do Marçal",
    "vila francisco": "Colônia do Marçal",
    "campana": "Campana Del Vento",
    "condominio monte verte": BAIRRO_MONTE_VERDE,
    "condominio monteverde": BAIRRO_MONTE_VERDE,
    "condominio dos inconfidentes": "Colinas dos Inconfidentes",
    "condomino jardins coloniais": BAIRRO_JARDIM_COLONIA,
    "jardim nossa senhora de fatima": BAIRRO_VILA_NS_FATIMA,
    "lenheiro": BAIRRO_RESIDENCIAL_LENHEIRO,
    "lot vista da serra": "Vista da Serra",
    "residencial novo horizonte": "Novo Horizonte",
    "villa rica": "Portal Vila Rica",
    "villa santa terezinha": "Vila Santa Terezinha",
    "fazenda pombal": "Pombal",
    "caminho morro grande": "Morro Grande",
    "povoado do fe": "Povoado do Fé",
    "sao judas tadeu caieiras": "São Judas Tadeu",
    "trindade caburu": "Caburu",
    "inocoop": "Inocoop",
    # São José dos Campos e Jacareí (principais variações)
    "jardim aquarius": "Jardim Aquarius",
    "jd aquarius": "Jardim Aquarius",
    "parque residencial aquarius": "Jardim Aquarius",
    "urbanova": "Urbanova",
    "urbanova i": "Urbanova",
    "vila ema": "Vila Ema",
    "vila adyana": "Vila Adyana",
    "vila adiana": "Vila Adyana",
    "jardim esplanada": "Jardim Esplanada",
    "jd esplanada": "Jardim Esplanada",
    "jardim esplanada ii": "Jardim Esplanada II",
    "jardim apolo": "Jardim Apolo",
    "jardim apolo i": "Jardim Apolo I",
    "jardim apolo ii": "Jardim Apolo II",
    "jardim das industrias": "Jardim das Indústrias",
    "jd das industrias": "Jardim das Indústrias",
    "jardim satelite": "Jardim Satélite",
    "jd satelite": "Jardim Satélite",
    "bosque dos eucaliptos": "Bosque dos Eucaliptos",
    "parque industrial": "Parque Industrial",
    "pq industrial": "Parque Industrial",
    "campos de sao jose": "Campos de São José",
    "vista verde": "Vista Verde",
    "eugenio de melo": "Eugênio de Melo",
    "eugenio de mello": "Eugênio de Melo",
    "santana": "Santana",
    "vila industrial": "Vila Industrial",
    "vila tatetuba": "Vila Tatetuba",
    "monte castelo": "Monte Castelo",
    "jardim oswaldo cruz": "Jardim Oswaldo Cruz",
    "jardim sao dimas": "Jardim São Dimas",
    "jardim america": "Jardim América",
    "jardim paulista": "Jardim Paulista",
    "jardim oriente": "Jardim Oriente",
    "jardim morumbi": "Jardim Morumbi",
    "jardim colonial": "Jardim Colonial",
    "jardim portugal": "Jardim Portugal",
    "jardim das colinas": "Jardim das Colinas",
    "jardim golfe": "Jardim do Golfe",
    "jardim do golfe": "Jardim do Golfe",
    "alphaville": "Alphaville",
    "condominio residencial alphaville": "Alphaville",
    "condominio residencial alphaville i": "Alphaville I",
    "condominio residencial alphaville ii": "Alphaville II",
    "flamboyant": "Parque Residencial Flamboyant",
    "parque residencial flamboyant": "Parque Residencial Flamboyant",
    "31 de marco": "31 de Março",
    "conjunto residencial trinta e um de marco": "31 de Março",
    "conjunto residencial esplanada do sol": "Esplanada do Sol",
    "portal dos passaros": "Portal dos Pássaros",
    "condominio recanto santa barbara": "Recanto Santa Bárbara",
    "recanto santa barbara residencial": "Recanto Santa Bárbara",
    "condominio residencial mirante do vale": "Mirante do Vale",
    "jardim residencial doutor lessa": "Jardim Dr. Lessa",
    "jardim doutor lessa": "Jardim Dr. Lessa",
    "jardim altavila": "Jardim Altavila",
    "vila branca": "Villa Branca",
    "villa branca": "Villa Branca",
    "loteamento villa branca": "Villa Branca",
    "jardim california": "Jardim Califórnia",
    "jardim santa maria": "Jardim Santa Maria",
    "mirante do vale": "Mirante do Vale",
    "parque santo antonio": "Parque Santo Antônio",
    "parque santo anotonio": "Parque Santo Antônio",
    "jardim maria amelia": "Jardim Maria Amélia",
    "loteamento jardim sol nascente": "Jardim Sol Nascente",
    "jardim sol nascente": "Jardim Sol Nascente",
    "parque meia lua": "Parque Meia Lua",
    "cidade jardim": "Cidade Jardim",
    "jardim florida": "Jardim Flórida",
    "jardim mesquita": "Jardim Mesquita",
    "jardim elza maria": "Jardim Elza Maria",
    "jardim das oliveiras": "Jardim das Oliveiras",
    "jardim santa marina": "Jardim Santa Marina",
    "parque california": "Parque Califórnia",
    "parque brasil": "Parque Brasil",
    "parque itamaraty": "Parque Itamaraty",
    "aviao": "Jardim Avião",
    "chacaras reunidas": "Chácaras Reunidas",
    "putim": "Putim",
    "torrao de ouro": "Torrão de Ouro",
    "residencial uniao": "Residencial União",
    "parque novo horizonte": "Parque Novo Horizonte",
    "jardim motorama": "Jardim Motorama",
    "parque residencial uniao": "Residencial União",
    "jardim sao jose": "Jardim São José",
    "sao francisco xavier": "São Francisco Xavier",
}

PALAVRAS_MINUSCULAS = {"de", "da", "do", "das", "dos", "e", "em", "no", "na", "nos", "nas", "del"}
ALGARISMOS_ROMANOS = {"i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii"}
BAIRROS_INVALIDOS = {
    "nao informado",
    "n i",
    "bairro",
    "bairro invalido",
    "bairro parque",
    "fim comercial",
    "condominio",
    "undefined",
    "distrito de",
    "dom",
    "entrada",
    "trevo",
    "represa",
    "povoado",
    "rodovia",
    "praia",
    "passa se o ponto",
    "a vagar",
    "zueira",
    "litoral norte",
    "med center",
    "life center del rei",
    "life center del rey",
    "edificio manhattan lacca",
    "edificio manhattan",
    "my view residence lacca",
    "my view residence",
    "berlin residence",
    "montrezor residencial evler",
    "montrezor residencial",
    "reserva das andorinhas inc",
    "reserva das andorinhas",
    "sollare residencial clube",
    "residencial vienna",
    "vila munich residencial",
    "benza home rezort",
    "benza home resort",
    "benza",
    "alta vista park",
    "conde de linhares",
    "recanto dos sinos",
    "condominio village 8 de dezembro",
    "residencial 31 marco",
    "residencial vila conde",
    "residencial vila nova",
    "residencial barbosa",
    "av leite de castro",
    "avenida leite de castro",
    "av 08 de dezembro",
    "av oito de dezembro",
    "avenida oito de dezembro",
    "alto da 8 de dezembro",
    "trevo da 8 dezembro",
    "trevo da av 08 de dezembro",
    "trevo de tiradentes",
    "trevo de",
    "trevo prados",
    "trevo do eloi",
    "br 265",
    "br265",
    "br 494",
    "br 383",
    "colonia do felizardo",
}
TERMOS_PARENTESES_IGNORAR = {
    "a vagar",
    "vago",
    "alugado",
    "vendido",
    "lancamento",
    "na planta",
    "em construcao",
    "oportunidade",
    "promocao",
    "exclusivo",
    "exclusividade",
    "disponivel",
}
PREFIXOS_NAO_BAIRRO = (
    "av ",
    "avenida ",
    "rua ",
    "rodovia ",
    "estrada ",
    "edificio ",
    "ed ",
    "trevo ",
)
TERMOS_ANUNCIO_CIDADE = ("fazenda", "sitio", "chacara", "casa", "lote", "hectare", "apartamento", "imoveis")
TERMOS_BAIRRO_DESCRICAO = (
    "casa no ",
    "casa com ",
    "chacara com ",
    "terreno com ",
    "excelente ",
    "otimo ",
    "otimos ",
    "passa se ",
    "quartos",
    "banheiros",
    "garagem",
    "piscina",
    "m2",
    "ao lado do ",
    "hectares",
)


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


def _eh_bairro_descricao_invalida(bairro: str, chave_b: str) -> bool:
    if len(bairro) > 50:
        return True
    if chave_b not in BAIRROS_CANONICOS:
        if any(chave_b.startswith(p) for p in PREFIXOS_NAO_BAIRRO):
            return True
        if re.match(r"^br\s*\d", chave_b):
            return True
    padded = f" {chave_b} "
    return any(termo in padded for termo in TERMOS_BAIRRO_DESCRICAO)


def _extrair_bairro_de_descricao(chave_b: str) -> Optional[str]:
    chaves_candidatas = sorted(
        (k for k in BAIRROS_CANONICOS if len(k) >= 6),
        key=len,
        reverse=True,
    )
    for k in chaves_candidatas:
        if re.search(rf"\b{re.escape(k)}\b", chave_b):
            return BAIRROS_CANONICOS[k]
    return None


def _finalizar_nome_bairro(bairro: str, chave_b: str) -> str:
    if chave_b in BAIRROS_CANONICOS:
        return BAIRROS_CANONICOS[chave_b]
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

    if chave_c not in CIDADES_CANONICAS and chave_c in BAIRROS_CANONICOS and (
        not bairro or chave_b in BAIRROS_INVALIDOS or chave_b == chave_c
    ):
        bairro_real = BAIRROS_CANONICOS[chave_c]
        cidade_real = CIDADE_TIRADENTES if bairro_real in BAIRROS_TIRADENTES else CIDADE_SJDR
        return bairro_real, cidade_real, (bairro_real, cidade_real)

    return bairro, cidade, None


def normalizar_localizacao(
    bairro_raw: Optional[str],
    cidade_raw: Optional[str],
    logradouro_raw: Optional[str] = None,
) -> Tuple[str, str]:
    """
    Normaliza o par (bairro, cidade), corrigindo sufixos '/ MG', inversões cidade/bairro,
    sub-bairros entre parênteses, entidades HTML e variações de grafia/acentuação.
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
    bairro = re.sub(r"\s+", " ", bairro).strip(" ,.-")
    if not bairro:
        return BAIRRO_NAO_INFORMADO, cidade

    bairro = _extrair_bairro_parenteses(bairro)
    chave_b = _chave_comparacao(bairro)
    chave_c = _chave_comparacao(cidade)

    if not chave_b or chave_b in BAIRROS_INVALIDOS or chave_b == chave_c:
        return BAIRRO_NAO_INFORMADO, cidade

    if _eh_bairro_descricao_invalida(bairro, chave_b):
        extraido = _extrair_bairro_de_descricao(chave_b)
        if not extraido:
            return BAIRRO_NAO_INFORMADO, cidade
        bairro_final = extraido
    else:
        bairro_final = _finalizar_nome_bairro(bairro, chave_b)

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
