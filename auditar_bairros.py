#!/usr/bin/env python3
"""
CLI somente-leitura para auditoria de qualidade e duplicidade de bairros no MongoDB.

Exemplos:
  python auditar_bairros.py --top 15
  python auditar_bairros.py --cidade "São José dos Campos" --similaridade 0.85
  python auditar_bairros.py --cidade "Jacareí" --min-imoveis 1
"""

import argparse
import difflib
import re
import unicodedata
from collections import Counter, defaultdict

from backend.database import imoveis_collection

BAIRRO_NAO_INFORMADO = "Não Informado"

PADROES_SUSPEITOS = {
    "abreviacoes": re.compile(
        r"^(?:(?:jd|pq|vl|res|cond|lot|conj|ch|chs|cid|st|sta|sto)\.\s*|(?:jd|pq|vl|res|cond|lot|conj|ch|chs|cid|st|sta|sto)\s+)",
        re.IGNORECASE,
    ),
    "prefixo_redundante": re.compile(
        r"^(condom[ií]nio residencial|condom[ií]nio|loteamento residencial|loteamento|conjunto residencial|conjunto habitacional|bairro do|bairro da|bairro)\s+",
        re.IGNORECASE,
    ),
    "logradouro_rodovia": re.compile(
        r"^(?:(?:rua|av|avenida|estrada|rodovia|rod|travessa|alameda|pra[çc]a)(?:\.|\s+)|r\.\s*|br[\s-]\d|sp[\s-]\d|mg[\s-]\d|km\s*\d)",
        re.IGNORECASE,
    ),
    "edificio_lancamento": re.compile(
        r"\b(edif[ií]cio|ed\.|home\s+resort|residence\s+club|residence\s+mall|corporate|office|business|med\s+center|life\s+center)\b",
        re.IGNORECASE,
    ),
    "pontuacao_ou_numero": re.compile(r"[?!;]|^\d+([.,]\d+)?$|^\d{5}-?\d{3}$"),
}

PREFIX_STRIP_RE = re.compile(
    r"^(condominio residencial|condominio|loteamento residencial|loteamento|conjunto residencial|conjunto habitacional|conjunto|parque residencial|jardim residencial|residencial|bairro do|bairro da|bairro|jd\.?|pq\.?|vl\.?|res\.?|cond\.?|lot\.?)\s+",
    re.IGNORECASE,
)


def _strip_accents(texto: str) -> str:
    if not texto:
        return ""
    return "".join(
        c for c in unicodedata.normalize("NFKD", texto) if not unicodedata.combining(c)
    ).lower().strip()


def _chave_nucleo(bairro: str) -> str:
    base = _strip_accents(bairro)
    base = PREFIX_STRIP_RE.sub("", base).strip()
    base = re.sub(r"[^a-z0-9\s]", " ", base)
    return re.sub(r"\s+", " ", base).strip()


def _carregar_dados(cidade_filtro: str | None = None):
    match = {"ativo": {"$ne": False}, "excluido": {"$ne": True}}
    if cidade_filtro:
        match["cidade"] = {"$regex": f"^{re.escape(cidade_filtro.strip())}$", "$options": "i"}
    return list(
        imoveis_collection.find(
            match,
            {"cidade": 1, "bairro": 1, "imobiliaria": 1, "_id": 0},
        )
    )


def _imprimir_resumo_cidades(by_city, top_n: int):
    total_ativos = sum(sum(c.values()) for c in by_city.values())
    total_pares = sum(
        len([b for b in c if b and b != BAIRRO_NAO_INFORMADO]) for c in by_city.values()
    )
    total_nao_inf = sum(c.get(BAIRRO_NAO_INFORMADO, 0) for c in by_city.values())
    pct_nao_inf = (total_nao_inf / total_ativos * 100) if total_ativos else 0.0

    print("=== RESUMO GERAL ===")
    print(f"Imóveis ativos: {total_ativos}")
    print(f"Cidades: {len(by_city)}")
    print(f"Pares cidade × bairro distintos (válidos): {total_pares}")
    print(f"Não Informado: {total_nao_inf} ({pct_nao_inf:.2f}%)")

    print(f"\n=== TOP {top_n} CIDADES ===")
    top_cities = sorted(by_city.items(), key=lambda x: -sum(x[1].values()))[:top_n]
    for cid, cnt in top_cities:
        validos = sum(1 for b in cnt if b and b != BAIRRO_NAO_INFORMADO)
        ativos = sum(cnt.values())
        nao_inf = cnt.get(BAIRRO_NAO_INFORMADO, 0)
        print(f"  {cid:<26} | ativos={ativos:<6} | bairros={validos:<4} | NaoInf={nao_inf}")


def _imprimir_duplicatas_exatas(by_city, min_imoveis: int, limite: int = 25):
    grupos = []
    for cid, cnt in by_city.items():
        mapa = defaultdict(list)
        for b, n in cnt.items():
            if not b or b == BAIRRO_NAO_INFORMADO or n < min_imoveis:
                continue
            mapa[_chave_nucleo(b)].append((b, n))
        for core, variants in mapa.items():
            if core and len(variants) > 1:
                grupos.append((cid, core, sorted(variants, key=lambda x: -x[1])))

    grupos.sort(key=lambda x: -sum(v[1] for v in x[2]))
    print(f"\n=== GRUPOS DE DUPLICATAS POR PREFIXO/ACENTO ({len(grupos)} grupos) ===")
    for cid, core, variants in grupos[:limite]:
        v_str = ", ".join(f"'{b}'({n})" for b, n in variants[:5])
        print(f"  {cid} [{core}]: {v_str}")


def _imprimir_duplicatas_fuzzy(by_city, cidade_filtro: str | None, limiar: float, min_imoveis: int, limite: int = 25):
    cidades_alvo = (
        list(by_city.keys())
        if cidade_filtro
        else [c for c, _ in sorted(by_city.items(), key=lambda x: -sum(x[1].values()))[:10]]
    )
    pares_similares = []
    for cid in cidades_alvo:
        itens = [
            (b, n, _strip_accents(b))
            for b, n in by_city[cid].items()
            if b and b != BAIRRO_NAO_INFORMADO and n >= min_imoveis
        ]
        itens.sort(key=lambda x: x[2])
        for i in range(len(itens)):
            b1, n1, k1 = itens[i]
            if len(k1) < 5:
                continue
            for j in range(i + 1, min(i + 25, len(itens))):
                b2, n2, k2 = itens[j]
                if k1 == k2 or len(k2) < 5:
                    continue
                if k1[0] != k2[0]:
                    continue
                ratio = difflib.SequenceMatcher(None, k1, k2).ratio()
                if ratio >= limiar:
                    pares_similares.append((ratio, cid, b1, n1, b2, n2))

    pares_similares.sort(key=lambda x: (-x[0], -(x[3] + x[5])))
    print(f"\n=== POSSÍVEIS TYPOS / DUPLICATAS FUZZY (>= {limiar:.2f}): {len(pares_similares)} pares ===")
    for ratio, cid, b1, n1, b2, n2 in pares_similares[:limite]:
        print(f"  [{ratio:.2f}] {cid}: '{b1}'({n1}) <-> '{b2}'({n2})")


def _imprimir_suspeitos(by_city, by_city_imob, min_imoveis: int):
    cont_cat = Counter()
    amostras = defaultdict(list)
    imob_nao_inf = Counter()
    imob_suspeitos = Counter()

    for cid, cnt in by_city.items():
        nao_inf = cnt.get(BAIRRO_NAO_INFORMADO, 0)
        if nao_inf:
            for imo, k in by_city_imob[cid][BAIRRO_NAO_INFORMADO].items():
                imob_nao_inf[imo] += k

        for b, n in cnt.items():
            if not b or b == BAIRRO_NAO_INFORMADO or n < min_imoveis:
                continue
            marcou = False
            for cat, pat in PADROES_SUSPEITOS.items():
                if pat.search(b):
                    cont_cat[cat] += 1
                    marcou = True
                    if len(amostras[cat]) < 8:
                        amostras[cat].append(f"{cid}: '{b}'({n})")
            if len(b) <= 2 or len(b) > 40:
                cont_cat["curto_ou_muito_longo"] += 1
                marcou = True
                if len(amostras["curto_ou_muito_longo"]) < 8:
                    amostras["curto_ou_muito_longo"].append(f"{cid}: '{b}'({n})")
            if marcou:
                for imo, k in by_city_imob[cid][b].items():
                    imob_suspeitos[imo] += k

    print("\n=== BAIRROS SUSPEITOS POR CATEGORIA ===")
    for cat, qtd in cont_cat.most_common():
        print(f"  [{qtd}] {cat}")
        for s in amostras[cat]:
            print(f"       - {s}")

    print("\n=== TOP 10 IMOBILIÁRIAS COM 'Não Informado' ===")
    for imo, qtd in imob_nao_inf.most_common(10):
        print(f"  {imo}: {qtd}")

    print("\n=== TOP 10 IMOBILIÁRIAS COM BAIRROS SUSPEITOS ===")
    for imo, qtd in imob_suspeitos.most_common(10):
        print(f"  {imo}: {qtd}")


def main():
    parser = argparse.ArgumentParser(description="Audita qualidade e duplicidade de bairros no MongoDB.")
    parser.add_argument("--cidade", default=None, help="Filtra auditoria para uma cidade específica.")
    parser.add_argument("--top", type=int, default=15, help="Quantidade de cidades no ranking (padrão: 15).")
    parser.add_argument("--min-imoveis", type=int, default=1, help="Mínimo de imóveis por bairro (padrão: 1).")
    parser.add_argument("--similaridade", type=float, default=0.86, help="Limiar fuzzy SequenceMatcher (padrão: 0.86).")
    args = parser.parse_args()

    if imoveis_collection is None:
        print("ERRO: MongoDB não conectado.")
        return

    docs = _carregar_dados(args.cidade)
    by_city = defaultdict(Counter)
    by_city_imob = defaultdict(lambda: defaultdict(Counter))

    for d in docs:
        cid = d.get("cidade") or ""
        bai = d.get("bairro") or BAIRRO_NAO_INFORMADO
        imo = d.get("imobiliaria") or "Desconhecida"
        by_city[cid][bai] += 1
        by_city_imob[cid][bai][imo] += 1

    _imprimir_resumo_cidades(by_city, args.top)
    _imprimir_duplicatas_exatas(by_city, args.min_imoveis)
    _imprimir_duplicatas_fuzzy(by_city, args.cidade, args.similaridade, args.min_imoveis)
    _imprimir_suspeitos(by_city, by_city_imob, args.min_imoveis)


if __name__ == "__main__":
    main()
