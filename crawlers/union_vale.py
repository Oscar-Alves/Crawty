from crawlers.base_union import BaseUnionCrawler


class AngelaMCrawler(BaseUnionCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.angelamimoveis.com.br",
            imobiliaria_nome="Angela M. Imóveis",
            prefixo_id="AngelaM",
            max_pages=max_pages,
        )


class LuccazaCrawler(BaseUnionCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.luccazaimoveis.com.br",
            imobiliaria_nome="Luccaza Imóveis",
            prefixo_id="Luccaza",
            max_pages=max_pages,
        )


class HugoImobiliariaCrawler(BaseUnionCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.hugoimobiliaria.com.br",
            imobiliaria_nome="Hugo Imobiliária",
            prefixo_id="Hugo",
            max_pages=max_pages,
        )


class VistaVerdeCrawler(BaseUnionCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.imobiliariavistaverde.com.br",
            imobiliaria_nome="Vista Verde Imobiliária",
            prefixo_id="VistaVerde",
            max_pages=max_pages,
        )


class LigiaGaiosoCrawler(BaseUnionCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.ligiagaiosoimoveis.com.br",
            imobiliaria_nome="Lígia Gaioso Imóveis",
            prefixo_id="LigiaGaioso",
            max_pages=max_pages,
        )


class CMCorretoraCrawler(BaseUnionCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.cmcorretoraimoveis.com.br",
            imobiliaria_nome="CM Corretora Imóveis",
            prefixo_id="CMCorretora",
            max_pages=max_pages,
        )


class MartinsImobCrawler(BaseUnionCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.martinsimob.com.br",
            imobiliaria_nome="Martins Assessoria Imobiliária",
            prefixo_id="MartinsImob",
            max_pages=max_pages,
        )
