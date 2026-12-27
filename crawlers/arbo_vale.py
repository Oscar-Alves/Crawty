from crawlers.base_arbo import BaseArboCrawler


class PiramideCrawler(BaseArboCrawler):
    def __init__(self, max_batches: int = 0):
        super().__init__(
            site_url="https://www.piramideimoveissjc.com.br",
            imobiliaria_nome="Pirâmide Imóveis",
            prefixo_id="Piramide",
            max_batches=max_batches,
        )


class EmbaixatrizCrawler(BaseArboCrawler):
    def __init__(self, max_batches: int = 0):
        super().__init__(
            site_url="https://www.embaixatrizimoveis.com.br",
            imobiliaria_nome="Embaixatriz Imóveis",
            prefixo_id="Embaixatriz",
            max_batches=max_batches,
        )
