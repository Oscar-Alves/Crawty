export const META_ESTADOS = {
    AC: { sigla: 'AC', nome: 'Acre', regiao: 'Norte' },
    AL: { sigla: 'AL', nome: 'Alagoas', regiao: 'Nordeste' },
    AP: { sigla: 'AP', nome: 'Amapá', regiao: 'Norte' },
    AM: { sigla: 'AM', nome: 'Amazonas', regiao: 'Norte' },
    BA: { sigla: 'BA', nome: 'Bahia', regiao: 'Nordeste' },
    CE: { sigla: 'CE', nome: 'Ceará', regiao: 'Nordeste' },
    DF: { sigla: 'DF', nome: 'Distrito Federal', regiao: 'Centro-Oeste' },
    ES: { sigla: 'ES', nome: 'Espírito Santo', regiao: 'Sudeste' },
    GO: { sigla: 'GO', nome: 'Goiás', regiao: 'Centro-Oeste' },
    MA: { sigla: 'MA', nome: 'Maranhão', regiao: 'Nordeste' },
    MT: { sigla: 'MT', nome: 'Mato Grosso', regiao: 'Centro-Oeste' },
    MS: { sigla: 'MS', nome: 'Mato Grosso do Sul', regiao: 'Centro-Oeste' },
    MG: { sigla: 'MG', nome: 'Minas Gerais', regiao: 'SJDR e Região' },
    PA: { sigla: 'PA', nome: 'Pará', regiao: 'Norte' },
    PB: { sigla: 'PB', nome: 'Paraíba', regiao: 'Nordeste' },
    PR: { sigla: 'PR', nome: 'Paraná', regiao: 'Sul' },
    PE: { sigla: 'PE', nome: 'Pernambuco', regiao: 'Nordeste' },
    PI: { sigla: 'PI', nome: 'Piauí', regiao: 'Nordeste' },
    RJ: { sigla: 'RJ', nome: 'Rio de Janeiro', regiao: 'Sudeste' },
    RN: { sigla: 'RN', nome: 'Rio Grande do Norte', regiao: 'Nordeste' },
    RS: { sigla: 'RS', nome: 'Rio Grande do Sul', regiao: 'Sul' },
    RO: { sigla: 'RO', nome: 'Rondônia', regiao: 'Norte' },
    RR: { sigla: 'RR', nome: 'Roraima', regiao: 'Norte' },
    SC: { sigla: 'SC', nome: 'Santa Catarina', regiao: 'Sul' },
    SP: { sigla: 'SP', nome: 'São Paulo', regiao: 'Vale do Paraíba e Região' },
    SE: { sigla: 'SE', nome: 'Sergipe', regiao: 'Nordeste' },
    TO: { sigla: 'TO', nome: 'Tocantins', regiao: 'Norte' },
};

export const obterNomeEstado = (uf) => {
    const sigla = String(uf || '').trim().toUpperCase();
    return META_ESTADOS[sigla]?.nome || sigla;
};

export const obterEstadosDisponiveis = (opcoes) => {
    const lista = Array.isArray(opcoes?.estados) ? opcoes.estados : [];
    const limpos = lista
        .filter(Boolean)
        .map((e) => String(e).trim().toUpperCase())
        .filter((uf) => Boolean(META_ESTADOS[uf]));
    if (limpos.length === 0) return ['MG', 'SP'];
    const prioridade = { MG: 0, SP: 1 };
    return Array.from(new Set(limpos)).sort(
        (a, b) =>
            (prioridade[a] ?? 99) - (prioridade[b] ?? 99) ||
            obterNomeEstado(a).localeCompare(obterNomeEstado(b), 'pt-BR')
    );
};

export const obterCidadesDoEstado = (opcoes, estado) => {
    const uf = String(estado || '').trim().toUpperCase();
    if (!uf) return opcoes?.cidades || [];
    return opcoes?.cidades_por_estado?.[uf] || [];
};

export const obterBairrosDoEscopo = (opcoes, estado, cidade) => {
    const cid = String(cidade || '').trim();
    if (cid && opcoes?.bairros_por_cidade?.[cid]) {
        return opcoes.bairros_por_cidade[cid];
    }
    const uf = String(estado || '').trim().toUpperCase();
    if (!uf) {
        return opcoes?.bairros || [];
    }
    const cidadesEstado = obterCidadesDoEstado(opcoes, uf);
    const conjunto = new Set();
    for (const c of cidadesEstado) {
        const bairrosCidade = opcoes?.bairros_por_cidade?.[c] || [];
        for (const b of bairrosCidade) {
            conjunto.add(b);
        }
    }
    return Array.from(conjunto).sort((a, b) => a.localeCompare(b));
};

export const obterImobiliariasDoEstado = (opcoes, estado) => {
    const uf = String(estado || '').trim().toUpperCase();
    if (!uf) return opcoes?.imobiliarias || [];
    const listaEstado = opcoes?.imobiliarias_por_estado?.[uf];
    if (Array.isArray(listaEstado)) {
        return listaEstado;
    }
    return opcoes?.imobiliarias || [];
};

export const inferirEstadoPelaCidade = (opcoes, cidade) => {
    const cid = String(cidade || '').trim();
    if (!cid) return '';
    const mapa = opcoes?.cidades_por_estado || {};
    for (const [uf, cidades] of Object.entries(mapa)) {
        if (Array.isArray(cidades) && cidades.includes(cid)) {
            return uf;
        }
    }
    return '';
};
