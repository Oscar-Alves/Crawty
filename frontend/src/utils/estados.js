export const META_ESTADOS = {
    MG: {
        sigla: 'MG',
        nome: 'Minas Gerais',
        regiao: 'SJDR e Região',
    },
    SP: {
        sigla: 'SP',
        nome: 'São Paulo',
        regiao: 'Vale do Paraíba e Região',
    },
    RJ: {
        sigla: 'RJ',
        nome: 'Rio de Janeiro',
        regiao: 'Outras regiões',
    },
    BA: {
        sigla: 'BA',
        nome: 'Bahia',
        regiao: 'Outras regiões',
    },
    GO: {
        sigla: 'GO',
        nome: 'Goiás',
        regiao: 'Outras regiões',
    },
    PR: {
        sigla: 'PR',
        nome: 'Paraná',
        regiao: 'Outras regiões',
    },
    DF: {
        sigla: 'DF',
        nome: 'Distrito Federal',
        regiao: 'Outras regiões',
    },
};

export const obterNomeEstado = (uf) => {
    const sigla = String(uf || '').trim().toUpperCase();
    return META_ESTADOS[sigla]?.nome || sigla;
};

export const obterEstadosDisponiveis = (opcoes) => {
    const lista = Array.isArray(opcoes?.estados) ? opcoes.estados : [];
    const limpos = lista.filter(Boolean).map((e) => String(e).trim().toUpperCase());
    if (limpos.length === 0) return ['MG', 'SP'];
    const prioridade = { MG: 0, SP: 1 };
    return Array.from(new Set(limpos)).sort(
        (a, b) => (prioridade[a] ?? 99) - (prioridade[b] ?? 99) || a.localeCompare(b)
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
