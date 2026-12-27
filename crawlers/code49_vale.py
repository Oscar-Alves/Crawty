from crawlers.base_code49 import BaseCode49Crawler


class AlternativaImoveisCrawler(BaseCode49Crawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.alternativaimoveissjc.com.br",
            imobiliaria_nome="Alternativa Imóveis SJC",
            prefixo_id="AlternativaSJC",
            max_pages=max_pages,
            cidade_padrao="São José dos Campos",
        )


class CrezioImoveisCrawler(BaseCode49Crawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.crezioimoveis.com.br",
            imobiliaria_nome="Crezio Imóveis",
            prefixo_id="Crezio",
            max_pages=max_pages,
            cidade_padrao="São José dos Campos",
        )


class MarceloTerraCrawler(BaseCode49Crawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.marceloterra.com.br",
            imobiliaria_nome="Marcelo Terra Imóveis",
            prefixo_id="MarceloTerra",
            max_pages=max_pages,
            cidade_padrao="São José dos Campos",
        )


class RosvaldoImoveisCrawler(BaseCode49Crawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.rosvaldo.com",
            imobiliaria_nome="Rosvaldo Imóveis",
            prefixo_id="Rosvaldo",
            max_pages=max_pages,
            cidade_padrao="Jacareí",
        )


class VictorianoImoveisCrawler(BaseCode49Crawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.victorianoimoveis.com.br",
            imobiliaria_nome="Victoriano Imóveis",
            prefixo_id="Victoriano",
            max_pages=max_pages,
            cidade_padrao="Jacareí",
        )
