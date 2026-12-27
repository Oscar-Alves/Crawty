import argparse
import os
import json
import logging
import time
import unicodedata
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor, as_completed

from crawlers import (
    ZanferCrawler,
    ChavesCrawler,
    FlavioCrawler,
    DomiciliumCrawler,
    LiderCrawler,
    KrasisCrawler,
    JFroesCrawler,
    FocoCrawler,
    BaseGestaoCrawler,
    ResendeCrawler,
    ContinuaCrawler,
    MendoncaCrawler,
    LongattiCrawler,
    LCImobiliariaCrawler,
    InvestCrawler,
    VertentesCrawler,
    SigmaCrawler,
    TetoCrawler,
    CasaMineiraCrawler,
    VenanciaCrawler,
    GuilhermeAugustoCrawler,
    MarceloCrawler,
    SavioCrawler,
    CelsoJrCrawler,
    CarazzaCrawler,
    TrindadeCrawler,
    TerraDosImoveisCrawler,
    GrotheLimaCrawler,
    I9ValeCrawler,
    ImoveisAquariusCrawler,
    NovellisCrawler,
    CorretoraNascimentoCrawler,
    UnikeCrawler,
    UrbanovaCrawler,
    I9SelectCrawler,
    SilverioCrawler,
    EthosCrawler,
    MilImoveisCrawler,
    FabricioLopesCrawler,
    PremiumImobCrawler,
    LTImoveisCrawler,
    ValterGoncalvesCrawler,
    AssertivaCrawler,
    PiramideCrawler,
    EmbaixatrizCrawler,
    GrupoKazaCrawler,
    AngelaMCrawler,
    LuccazaCrawler,
    HugoImobiliariaCrawler,
    VistaVerdeCrawler,
    LigiaGaiosoCrawler,
    CMCorretoraCrawler,
    MartinsImobCrawler,
    CasaImobiliariaCrawler,
    EmiliaImoveisCrawler,
    EspacoImobiliarioCrawler,
    SistemaImoveisSJCCrawler,
    AmagaiCrawler,
    AdemirCrawler,
    AlternativaImoveisCrawler,
    CrezioImoveisCrawler,
    MarceloTerraCrawler,
    RosvaldoImoveisCrawler,
    VictorianoImoveisCrawler,
    RiccioCrawler,
    IndependenceCrawler,
    PolenCrawler,
    GilImobCrawler,
    LisuraCrawler,
    DuabelasCrawler,
)

# Diretório padrão para salvar os arquivos individuais de cada crawler
OUTPUT_DIR = "dados_imoveis"

# Configuração de Log para mostrar threads
logging.basicConfig(level=logging.INFO, format='%(asctime)s - [%(threadName)s] - %(levelname)s - %(message)s')

def gerar_slug(texto):
    """
    Normaliza o nome da imobiliária para gerar nomes de arquivos seguros.
    Exemplo: 'Flávio Vitor' -> 'flavio_vitor', 'Líder' -> 'lider'
    """
    normalizado = unicodedata.normalize('NFKD', texto).encode('ASCII', 'ignore').decode('utf-8')
    slug = ''.join(c if c.isalnum() else '_' for c in normalizado.lower()).strip('_')
    while '__' in slug:
        slug = slug.replace('__', '_')
    return slug

def salvar_dados(nome_arquivo, dados):
    """
    Salva os dados coletados de um crawler em um arquivo JSON individual.
    """
    try:
        os.makedirs(os.path.dirname(nome_arquivo), exist_ok=True)
        with open(nome_arquivo, 'w', encoding='utf-8') as f:
            json.dump(dados, f, ensure_ascii=False, indent=4)
        print(f"-> Arquivo salvo com sucesso: '{nome_arquivo}' ({len(dados)} imóveis)")
    except IOError as e:
        print(f"Erro ao salvar arquivo '{nome_arquivo}': {e}")

def executar_crawler(crawler_class, source_name, output_dir=OUTPUT_DIR):
    """
    Função wrapper para instanciar, rodar e salvar imediatamente o JSON individual do crawler.
    """
    start_time = time.time()
    try:
        print(f"> Iniciando Crawler: {source_name}...")

        crawler = crawler_class()
        imoveis = crawler.buscar_imoveis() or []

        # Marca a fonte em cada imóvel
        for imovel in imoveis:
            imovel['crawler_source'] = source_name

        duration = time.time() - start_time
        print(f"> Finalizado {source_name}. Capturados: {len(imoveis)} em {duration:.2f}s")

        if len(imoveis) == 0:
            return {
                "source": source_name,
                "crawler_class": crawler_class.__name__,
                "arquivo": None,
                "total": 0,
                "tempo": round(duration, 2),
                "sucesso": False,
                "status": "falha",
                "motivo": "Retornou 0 imóveis",
            }

        # Salva o arquivo individual imediatamente após o processamento
        slug = gerar_slug(source_name)
        caminho_arquivo = os.path.join(output_dir, f"imoveis_{slug}.json")
        salvar_dados(caminho_arquivo, imoveis)

        return {
            "source": source_name,
            "crawler_class": crawler_class.__name__,
            "arquivo": caminho_arquivo,
            "total": len(imoveis),
            "tempo": round(duration, 2),
            "sucesso": True,
            "status": "ok",
            "motivo": "",
        }
    except Exception as e:
        duration = time.time() - start_time
        print(f"ERRO CRÍTICO no crawler {source_name}: {e}")
        return {
            "source": source_name,
            "crawler_class": crawler_class.__name__,
            "arquivo": None,
            "total": 0,
            "tempo": round(duration, 2),
            "sucesso": False,
            "status": "falha",
            "motivo": str(e),
        }

TASKS_SJDR = [
    (CarazzaCrawler, 'Carazza'),
    (ZanferCrawler, 'Zanfer'),
    (InvestCrawler, 'Invest'),
    (ChavesCrawler, 'Chaves'),
    (VenanciaCrawler, 'Venância'),
    (FlavioCrawler, 'Flavio Vitor'),
    (LCImobiliariaCrawler, 'LC Imobiliária'),
    (DomiciliumCrawler, 'Domicilium'),
    (VertentesCrawler, 'Vertentes'),
    (LiderCrawler, 'Líder'),
    # (MarceloCrawler, 'Marcelo Corretor'), # Desativado: domínio marcelocorretordeimoveis.com expirado/estacionado (/lander)
    (KrasisCrawler, 'Krasis'),
    # (CasaMineiraCrawler, 'Casa Mineira'), # Desativado do CI: bloqueia IPs do GitHub Actions com HTTP 403 (uso manual local se necessário)
    (JFroesCrawler, 'JFróes'),
    (TerraDosImoveisCrawler, 'Terra dos Imóveis'),
    (FocoCrawler, 'Foco'),
    (GuilhermeAugustoCrawler, 'Guilherme Augusto'),
    (ContinuaCrawler, 'Contínua'),
    (TrindadeCrawler, 'Trindade'),
    (ResendeCrawler, 'Resende'),
    (SigmaCrawler, 'Sigma'),
    (MendoncaCrawler, 'Mendonça'),
    (TetoCrawler, 'Teto Imóveis'),
    (CelsoJrCrawler, 'Celso Jr'),
    (SavioCrawler, 'Sávio Corretor'),
]

# Fase 1 + Fase 2 + Fase 3 — Vale do Paraíba (São José dos Campos, Jacareí e região)
# Intercalado entre todas as plataformas para balancear concorrência e evitar sobrecarga em APIs compartilhadas.
TASKS_VALE_PARAIBA = [
    (GrotheLimaCrawler, 'Grothe e Lima'),
    (RiccioCrawler, 'Riccio Imóveis'),
    (AlternativaImoveisCrawler, 'Alternativa Imóveis SJC'),
    (PiramideCrawler, 'Pirâmide Imóveis'),
    (GrupoKazaCrawler, 'Grupo Kaza'),
    (AmagaiCrawler, 'Amagai Imóveis'),
    (AngelaMCrawler, 'Angela M. Imóveis'),
    (CasaImobiliariaCrawler, 'Casa Imobiliária'),
    (IndependenceCrawler, 'Independence Imóveis'),
    (I9ValeCrawler, 'i9vale'),
    (LuccazaCrawler, 'Luccaza Imóveis'),
    (CrezioImoveisCrawler, 'Crezio Imóveis'),
    (AdemirCrawler, 'Ademir Imóveis'),
    (GilImobCrawler, 'Gil Imob'),
    (ImoveisAquariusCrawler, 'Imóveis Aquarius'),
    (EmbaixatrizCrawler, 'Embaixatriz Imóveis'),
    (HugoImobiliariaCrawler, 'Hugo Imobiliária'),
    (EmiliaImoveisCrawler, 'Emília Imóveis'),
    (PolenCrawler, 'Pólen Imobiliária'),
    (NovellisCrawler, 'Novellis'),
    (MarceloTerraCrawler, 'Marcelo Terra Imóveis'),
    (VistaVerdeCrawler, 'Vista Verde Imobiliária'),
    (CorretoraNascimentoCrawler, 'Corretora Nascimento'),
    (EspacoImobiliarioCrawler, 'Espaço Imobiliário'),
    (LisuraCrawler, 'Lisura Imóveis'),
    (UnikeCrawler, 'Unike Imóveis'),
    (LigiaGaiosoCrawler, 'Lígia Gaioso Imóveis'),
    (RosvaldoImoveisCrawler, 'Rosvaldo Imóveis'),
    (UrbanovaCrawler, 'Urbanova Imóveis'),
    (SistemaImoveisSJCCrawler, 'Sistema Imóveis SJC'),
    (DuabelasCrawler, 'Duabelas Imobiliária'),
    (I9SelectCrawler, 'i9 Select'),
    (CMCorretoraCrawler, 'CM Corretora Imóveis'),
    (VictorianoImoveisCrawler, 'Victoriano Imóveis'),
    (SilverioCrawler, 'Silvério Imobiliária'),
    (MartinsImobCrawler, 'Martins Assessoria'),
    (EthosCrawler, 'Ethos Imobiliária'),
    (MilImoveisCrawler, 'Mil Imóveis'),
    (FabricioLopesCrawler, 'Fabrício Lopes'),
    (PremiumImobCrawler, 'Premium Imob'),
    (LTImoveisCrawler, 'LT Imóveis'),
    (ValterGoncalvesCrawler, 'Valter Gonçalves'),
    (AssertivaCrawler, 'Assertiva'),
]


def _selecionar_tasks_por_regiao(regiao):
    if regiao == "sjdr":
        return list(TASKS_SJDR)
    if regiao == "vale_paraiba":
        return list(TASKS_VALE_PARAIBA)
    return list(TASKS_SJDR) + list(TASKS_VALE_PARAIBA)


def parse_args():
    parser = argparse.ArgumentParser(description="Executa os crawlers do MatchLar.")
    parser.add_argument(
        "--regiao",
        choices=["sjdr", "vale_paraiba", "todas"],
        default="todas",
        help="Região de imobiliárias a capturar (padrão: todas).",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=6,
        help="Número máximo de threads simultâneas (padrão: 6).",
    )
    return parser.parse_args()


def main():
    args = parse_args()
    regiao = args.regiao
    workers = max(1, args.workers)

    start_global = time.time()
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    tasks = _selecionar_tasks_por_regiao(regiao)

    print(f"--- Iniciando Captura Concorrente de {len(tasks)} Imobiliárias [região: {regiao}] ---")
    print(f"Arquivos individuais serão gerados em: '{OUTPUT_DIR}/'\n")

    resumos = []
    with ThreadPoolExecutor(max_workers=workers) as executor:
        futures = [executor.submit(executar_crawler, cls, name, OUTPUT_DIR) for cls, name in tasks]

        for future in as_completed(futures):
            resumo = future.result()
            resumos.append(resumo)

    total_time = time.time() - start_global
    total_imoveis = sum(r["total"] for r in resumos)
    resumos_ordenados = sorted(resumos, key=lambda x: x["source"])
    falhas = [r for r in resumos_ordenados if r.get("status") == "falha" or not r.get("sucesso")]

    relatorio = {
        "regiao": regiao,
        "executado_em": datetime.now(timezone.utc).isoformat(),
        "duracao_total_s": round(total_time, 2),
        "total_crawlers": len(resumos_ordenados),
        "total_imoveis": total_imoveis,
        "resumo_saude": {
            "ok": len(resumos_ordenados) - len(falhas),
            "alerta": 0,
            "falha": len(falhas),
        },
        "crawlers": resumos_ordenados,
    }
    caminho_relatorio = os.path.join(OUTPUT_DIR, "_relatorio_execucao.json")
    try:
        with open(caminho_relatorio, "w", encoding="utf-8") as f:
            json.dump(relatorio, f, ensure_ascii=False, indent=2)
    except IOError as e:
        print(f"Aviso: não foi possível salvar relatório de execução: {e}")

    print("\n" + "=" * 70)
    print("RESUMO DA EXECUÇÃO")
    print("=" * 70)
    for r in resumos_ordenados:
        status = "OK" if r["sucesso"] else "FALHA"
        arquivo = r["arquivo"] or "Nenhum"
        detalhe = f" | Motivo: {r['motivo']}" if r.get("motivo") else ""
        print(f"[{status}] {r['source']:<22} | {r['total']:>5} imóveis | {r['tempo']:>6.2f}s | {arquivo}{detalhe}")
    print("=" * 70)
    if falhas:
        print(f"ATENÇÃO: {len(falhas)} crawler(s) apresentaram FALHA:")
        for f_item in falhas:
            print(f"  - {f_item['source']}: {f_item.get('motivo') or 'Erro desconhecido'}")
        print("=" * 70)
    print(f"Total geral capturado: {total_imoveis} imóveis em {total_time:.2f}s")
    print(f"Relatório técnico salvo em '{caminho_relatorio}'.")
    print("Utilize 'python loader_mongo.py' para selecionar quais arquivos enviar ao MongoDB.")

if __name__ == "__main__":
    main()