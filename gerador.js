name: Backtest
on:
  schedule:
    - cron: "40 9 * * 3"   # quarta, 6h40 de Brasília
  workflow_dispatch:
permissions:
  contents: write
concurrency:
  group: resultados
  cancel-in-progress: false
jobs:
  backtest:
    runs-on: ubuntu-latest
    timeout-minutes: 60
    steps:
      - uses: actions/checkout@v4
        with:
          ref: main
      - run: node vazamento.js
      - run: node backtest.js
      - run: |
          git config user.name github-actions
          git config user.email github-actions@users.noreply.github.com
          git add dados/backtest.json
          git diff --cached --quiet && exit 0
          git commit -m "Atualiza backtest"
          git pull --rebase && git push
