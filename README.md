# ⚡ Studia Cards

**Estude com flashcards. Revise no momento certo. Aprenda para lembrar.**

Studia Cards é uma aplicação web de estudos baseada em flashcards e repetição espaçada, desenvolvida para auxiliar na organização do conhecimento e na memorização de longo prazo. Pode ser utilizada diretamente no navegador ou instalada como aplicativo web progressivo (PWA), inclusive para estudar offline após o carregamento inicial e a preparação do cache.

[Acessar Studia Cards](https://grec100001.github.io/Studia-Cards-app/)

## Recursos

- Criação e organização de flashcards em baralhos por matéria ou assunto.
- Revisões programadas com os algoritmos FSRS e SM-2 Adaptado.
- Avaliação das respostas para ajustar os próximos intervalos de revisão.
- Observações individuais nos cartões.
- Estatísticas de desempenho, distribuição de avaliações, progresso e retenção semanal por baralho.
- Importação e exportação de cartões e backup da coleção.
- Prompt para auxiliar na criação de flashcards com ferramentas externas de inteligência artificial.
- Armazenamento local no navegador e sincronização em nuvem mediante conta e conexão.
- Interface responsiva, temas personalizáveis e instalação como PWA.

## Como estudar

1. Crie um baralho e adicione ou importe seus flashcards.
2. Escolha o algoritmo de repetição espaçada nas configurações.
3. Abra a área de estudo, tente recordar a resposta e vire o cartão.
4. Avalie seu desempenho. O algoritmo calcula a próxima revisão.
5. Acompanhe as revisões pendentes e as estatísticas para orientar seus estudos.

## Repetição espaçada

O FSRS utiliza o histórico de avaliações para estimar a memória e ajustar os intervalos de revisão conforme a retenção desejada. O SM-2 Adaptado combina intervalos progressivos com etapas curtas de reaprendizagem. Os resultados dependem da regularidade dos estudos e da qualidade das avaliações.

## Uso offline e instalação

Acesse a aplicação inicialmente com internet e aguarde o carregamento dos recursos. Em um navegador compatível, utilize a opção de instalação do aplicativo ou de adição à tela inicial. Depois que os recursos estiverem disponíveis no cache, é possível estudar e revisar os cartões armazenados localmente sem conexão.

A sincronização em nuvem, o acesso a serviços externos de IA e o primeiro carregamento exigem internet. Limpar os dados do navegador pode remover a coleção local; mantenha backups periódicos.

## Desenvolvimento

Tecnologias: React, Vite, JavaScript, Tailwind CSS, ts-fsrs, Supabase e tecnologias PWA.

```bash
git clone https://github.com/grec100001/Studia-Cards-app.git
cd Studia-Cards-app
npm ci
npm run dev
```

Para executar os testes e gerar a versão de produção:

```bash
npm test
npm run build
```

A versão pública é hospedada no GitHub Pages.

## Licença

Projeto de código aberto sob a [licença MIT](LICENSE).
