from crawlers.base_imobibrasil import BaseImobiBrasilCrawler


class CasaImobiliariaCrawler(BaseImobiBrasilCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.casaimobiliaria.com",
            imobiliaria_nome="Casa Imobiliária",
            prefixo_id="CasaImob",
            max_pages=max_pages,
        )


class EmiliaImoveisCrawler(BaseImobiBrasilCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.emiliaimoveism.com.br",
            imobiliaria_nome="Emília Imóveis",
            prefixo_id="EmiliaImoveis",
            max_pages=max_pages,
        )


class EspacoImobiliarioCrawler(BaseImobiBrasilCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.espacoimob.com.br",
            imobiliaria_nome="Espaço Imobiliário",
            prefixo_id="EspacoImob",
            max_pages=max_pages,
        )


class SistemaImoveisSJCCrawler(BaseImobiBrasilCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.sistemaimoveissjc.com.br",
            imobiliaria_nome="Sistema Imóveis SJC",
            prefixo_id="SistemaImoveis",
            max_pages=max_pages,
            cidade_padrao="São José dos Campos",
        )
