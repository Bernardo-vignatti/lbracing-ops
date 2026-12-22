<div align="center">

# LBracing Ops

**Painel de despacho em tempo real para uma comunidade de corrida.**<br>
A race control abre uma chamada de Safety Car ou Medical Car, e quem está de plantão vê no celular sem recarregar a página.

[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-ff2d55)](LICENSE)
![Next.js](https://img.shields.io/badge/Next.js-15-0b0e14?logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Realtime-3ecf8e?logo=supabase&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-instal%C3%A1vel-14191d)

[Read in English](README.md) · [Manual de operação](docs/MANUAL.md) · [Changelog](CHANGELOG.md)

<img src="docs/images/board.png" alt="Painel de despacho com duas chamadas ativas, botões de despacho rápido e lista de unidades" width="100%">

<sub>As imagens usam dados de demonstração.</sub>

</div>

## Por que existe

A LBracing organiza corridas num servidor de Emergency Response: Liberty County (Roblox). Durante a corrida, a staff precisa saber quem está indo para onde, na hora. O painel troca mensagens espalhadas por um quadro único, igual em todos os celulares.

## Recursos

| | |
|---|---|
| 🚨 **Quick Deploy** | Cinco botões de um toque: escolha o local, marque as unidades se quiser e confirme. |
| 📋 **Chamadas ao vivo** | Cada chamada passa por `Open → Units En Route → On Scene → Closed`, com unidades, notas e recorte do mapa. |
| 🗺️ **Mapa da pista** | A staff desenha circuitos e marca pontos. O despacho escolhe o local direto no traçado ativo. |
| 🔔 **Alerta de despacho** | O celular da unidade designada apita e vibra até alguém tocar em **Acknowledge**. |
| 🏁 **Status da corrida** | Uma faixa em todas as telas, controlada só por admins. |
| 📡 **Presença** | Quem perde sinal ou fecha a aba sai de plantão sozinho depois de uma carência. |
| 🔐 **Papéis** | Admin, Staff, TSS e RRT, garantidos por RLS no banco, não por botões escondidos. |

<table>
<tr>
<td width="68%"><img src="docs/images/map.png" alt="Editor do mapa com um circuito e seis pontos"></td>
<td width="32%"><img src="docs/images/mobile.png" alt="Painel de despacho no celular"></td>
</tr>
</table>

## Como funciona

```mermaid
flowchart LR
  A[Race control<br>Quick Deploy] --> B[(Supabase<br>Postgres + RLS)]
  B --> C[Triggers<br>designam e liberam unidades]
  C --> B
  B --> D[Um canal Realtime]
  D --> E[Todos os celulares<br>board, mapa, log]
  E -. presença + heartbeat .-> B
```

- **Um canal só de Realtime.** O `OpsProvider` busca os dados uma vez e todas as telas leem o mesmo estado. As mudanças são otimistas e o Realtime reconcilia.
- **As regras ficam no banco.** Designar unidade, liberar ao fechar a chamada e promover o primeiro admin são triggers em [`supabase/schema.sql`](supabase/schema.sql).
- **A presença exige confirmação.** A queda do WebSocket abre uma carência de 15 s, e o banco recusa tirar de plantão quem ainda manda heartbeat.

## Como rodar

Requer Node.js e um projeto grátis no [Supabase](https://supabase.com).

```bash
npm install
cp .env.example .env.local   # preencha a URL e a publishable key do seu projeto
npm run dev                  # http://localhost:3000
```

Antes da primeira execução, rode o [`supabase/schema.sql`](supabase/schema.sql) no SQL Editor do Supabase. **A primeira conta cadastrada vira admin**, então crie a sua antes de divulgar o link. O [manual](docs/MANUAL.md) cobre configuração, publicação, receitas de SQL e problemas comuns.

<details>
<summary><b>Estrutura do projeto</b></summary>

```
app/                 rotas: board, roster, mapa, log, admin, login
components/
├─ OpsProvider.tsx   estado, realtime, presença e mutações
├─ CallCard.tsx      card da chamada, com unidades e recorte do mapa
├─ map/              mapa em SVG: canvas, miniatura e editor
└─ ui/               componentes compartilhados
lib/                 permissões, geometria do mapa, som, clientes Supabase
supabase/schema.sql  tabelas, políticas RLS, triggers e funções
```
</details>

## Limitações conhecidas

- Ainda não há testes automáticos. As verificações atuais são a checagem de tipos e o build de produção.
- O iOS não deixa sites vibrarem: no iPhone há só som e faixa.
- Navegadores bloqueiam som até o primeiro toque na página.
- Projetos gratuitos do Supabase pausam depois de cerca de uma semana sem acesso.

## Licença

[MIT](LICENSE).
