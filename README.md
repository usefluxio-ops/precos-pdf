# Preços | Do PDF à planilha

[Abrir a demonstração](https://usefluxio-ops.github.io/precos-pdf/) · [Baixar Excel](./Precos.xlsx) · [Baixar PDF](./Precos.pdf)

Clique em **Experimentar com o PDF de exemplo** ou envie a tabela fictícia da Oficina Modelo. A aplicação roda no navegador, sem chave de API, armazenamento de PDFs no servidor ou envio de dados a terceiros. Use um Chrome recente. Apenas a preferência de tema fica salva.

## Fluxo e limites

1. PDF.js lê os elementos de texto. O adaptador reconhece grades, configurações que continuam entre páginas e listas de acabamento com preços em reais.
2. Nas páginas digitalizadas, Tesseract.js executa OCR neural em português. Uma leitura por bloco é comparada a uma leitura esparsa dos valores. Uma passagem binarizada ajuda a distinguir O de 0 no sufixo de códigos numéricos. As leituras usam o mesmo modelo e podem compartilhar erros.
3. O código considera a vigência da tabela, aplica erratas explícitas, preserva o valor impresso e anota as condições temporais. Não calcula preços hipotéticos, IPI, frete, desconto à vista nem a opção especial de tecido do cliente. Promoções refletem o início da vigência, não uma cotação para a data de hoje.
4. Valores sob consulta ou ausentes ficam vazios com situações distintas. A regra de triagem sinaliza uma grade interna mais de 30% abaixo ou 50% acima de ambas as vizinhas. São limites de demonstração, a calibrar por família. Confirme divergências comerciais com o fornecedor.
5. Escolha **Baixar Excel** (ExcelJS, preços numéricos, filtros e aba de conferência) ou **Baixar PDF** (jsPDF, preços agrupados por código). Após uma revisão, selecione a extração automática ou a cópia revisada antes de baixar.

O escopo validado é o layout de exemplo. Novos fornecedores requerem validação de cobertura. A detecção de páginas incompletas não garante a detecção de cada omissão. Não há LLM ou publicação automática em ERP. Para novos formatos, proponho comparar extração multimodal com o adaptador em um conjunto independente antes de trocar de estratégia.

## Executar e testar

A pasta docs contém a aplicação estática e dependências locais. Na raiz do repositório, execute:

    python -m http.server 8127 --bind 127.0.0.1 --directory docs

Abra http://127.0.0.1:8127. Para o teste automatizado, instale Node 24, Chrome e, em outro terminal:

    npm ci
    npm test

O teste usa o PDF original, confere a saída, altera uma cópia e verifica se o conteúdo da planilha original continua idêntico. Para reconstruir as dependências do navegador, execute node prepare.mjs.

## Resultado do exemplo

104 variações, 100 com preço numérico, duas sob consulta e duas sem preço indicado. O preço de R$ 1.389,00 do JAT-02 foi mantido e sinalizado. A errata do CAM-01, o preço promocional do ALE-65 e a saída de linha do QUA-45 constam na exportação. O resultado mede cobertura do exemplo, não precisão geral.

Desenvolvimento com apoio do Codex. Dependências e licenças na pasta docs/lib e em package-lock.json.


