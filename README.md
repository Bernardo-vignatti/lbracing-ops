# LBracing Ops Deploy

Painel de despacho em tempo real para a staff da **LBracing**, servidor de corrida
de ERLC (Emergency Response: Liberty County, Roblox).

Durante uma corrida, a race control abre chamadas ("Safety Car", "Medical Car")
e todo mundo de plantão vê na hora, no celular, sem recarregar a página.

> A interface do app é toda em inglês, por decisão de projeto. Esta documentação
> está em português por ser o manual de operação. Se preferir tudo em inglês, é
> só pedir.

---

## Índice

- [Como funciona numa corrida](#como-funciona-numa-corrida)
- [Quem pode fazer o quê](#quem-pode-fazer-o-quê)
- [Stack e custo](#stack-e-custo)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Configuração inicial](#configuração-inicial)
- [Rodar localmente](#rodar-localmente)
- [Publicar mudanças](#publicar-mudanças)
- [Receitas de SQL](#receitas-de-sql) ← comandos de emergência
- [Problemas comuns](#problemas-comuns)
- [Limites dos planos grátis](#limites-dos-planos-grátis)
- [O que não foi construído](#o-que-não-foi-construído)

---

## Como funciona numa corrida

**Quick Deploy** — cinco botões coloridos na parte de baixo da tela. Um toque
abre o fluxo: escolhe o local → (opcional) marca as unidades → **Confirm
Dispatch**. A chamada aparece na tela de todo mundo instantaneamente.

**Call cards** — cada chamada vira um card numerado (`#1`, `#2`...). Tocar
expande: avançar status (`Open → Units En Route → On Scene → Closed`), designar
ou liberar unidades, editar local, escrever notas.

**Units panel** — todo mundo de plantão, agrupado por time. Com uma chamada
aberta, tocar numa unidade disponível designa ela àquela chamada.

**Fechar uma chamada** tira ela do board, joga no **Log** e libera automaticamente
todas as unidades que estavam nela.

**A bolinha ao lado do logo** é a conexão em tempo real: verde = ao vivo,
amarelo = conectando, vermelho = caiu. O app também re-sincroniza sozinho quando
o celular volta do modo de espera, então tela bloqueada nunca deixa dado velho.

**A faixa de Race Status** fica logo abaixo da navegação, em todas as telas:
`NO RACE`, `STARTING SOON`, `RACE LIVE`, `RACE PAUSED` ou `FINISHED`. Só admin
muda (é um botão pra ele, texto pro resto), e a mudança aparece na hora em todo
mundo que está logado. Dá pra pendurar um nome de sessão junto ("Round 4 —
Feature Race") e o horário é carimbado pelo banco, não pelo celular de quem
apertou.

**Quando você é despachado**, o celular apita e vibra: um bipe duplo repetido a
cada 5s (até 6 vezes) e uma faixa **You are dispatched · #12 · Turn 3** que só
some quando você toca em **Acknowledge**. É de propósito que insista — a unidade
pode estar com o telefone no bolso. O som é sintetizado na hora (nada de arquivo
pra baixar) e cada aparelho tem seu próprio mudo, no 🔔 do cabeçalho.

Navegador nenhum toca som antes de você encostar na tela pelo menos uma vez, então
o app destrava o áudio no seu primeiro toque em qualquer lugar. Se mesmo assim
estiver bloqueado, a vibração e a faixa continuam funcionando e o próprio botão
Acknowledge serve de destrave pras próximas.

Quem despacha a si mesmo não leva susto — o alerta só toca pra designação feita
por outra pessoa.

### Locais e o mapa da pista

O local de uma chamada sai do **nosso** mapa, na aba **Map** — não tem mais site
de terceiro no meio. Quem é staff/admin desenha; todo mundo usa.

**No card da chamada**, o board mostra os nomes das unidades designadas e um
recorte do mapa já centralizado no local ("Turn 12"), com o ponto pulsando.
Abriu o card, o recorte vira o mapa inteiro, com zoom. Funciona mesmo em chamada
antiga sem coordenada: o app casa pelo nome do pin, e entende `Grid E4` de volta
pro quadrado certo.

**Vários traçados.** Dá pra ter quantos circuitos quiser (chips no topo da aba
Map, `+ New track`), cada um com sua imagem, seu traçado e seus pins. Um deles é
o **ACTIVE** — é sobre ele que todo o despacho acontece. Editar um traçado que
não está ativo não mexe em nada no board; trocar o ativo é um toque em **Set as
active** antes da corrida. Apagar um traçado leva os pins dele junto.

**No modo editor** (aba Map, só staff/admin) tem três ferramentas:

- **Look** — arrastar pra mover, pinça ou rolagem pra zoom.
- **Draw track** — toca ao longo do circuito pra ir traçando a linha. Tocar num
  cantinho (o quadradinho branco) apaga aquele ponto. "Undo point", "Clear",
  alternar entre laço fechado e linha aberta, e só então **Save track** — o
  traçado é rascunho até salvar.
- **Pins** — toca no mapa pra cravar um ponto, dá o nome ("Turn 3", "Pit Exit")
  e pronto. Arrastar um pin move; tocar num pin abre renomear/apagar. Pins
  salvam na hora, sem botão de salvar.

**Imagem de fundo** — em "Background image" dá pra subir um arquivo (vai pro
bucket `track-map` do Supabase) ou colar uma URL. Traçado e pins são guardados
como fração da imagem (0 a 1), então trocar o fundo por uma versão maior do
**mesmo** mapa mantém tudo no lugar.

**Na hora de despachar**, o seletor de local abre o traçado ativo: toca num pin e
o local está escolhido. Tocar fora de um pin pega o pin mais próximo se houver um
por perto, senão devolve uma referência de grade tipo `Grid E4` — que dá pra
falar no rádio. Qualquer local escolhido pelo mapa guarda também a coordenada, e é
isso que faz o recorte aparecer no card. O campo de texto continua aceitando
qualquer coisa digitada (aí a chamada fica sem mapa, a não ser que o texto bata
com o nome de um pin).

Enquanto não existir nenhum pin, as sugestões rápidas vêm de `COMMON_LOCATIONS`
em [`lib/constants.ts`](lib/constants.ts) (nomes genéricos de exemplo). Assim que
o mapa tiver pins, são eles que aparecem — não precisa mais mexer nessa lista.

### Sair de plantão sem avisar

Fechar a aba, perder sinal, o celular bloquear ou simplesmente sumir agora tira a
unidade de plantão sozinho — antes ela ficava "Available" pra sempre e o painel
mentia.

Quem detecta é o **Realtime Presence** do Supabase: o que dispara é a conexão
WebSocket cair, então crash, aba fechada e 4G ruim são todos iguais pra ele
(`beforeunload` não serve — não dispara em iOS nem em queda de conexão). Depois
de ~15 segundos de carência, pra aguentar um F5 ou um túnel, quem ficou online
marca a unidade como `Off Duty`.

Duas travas de segurança:

- A carência olha o **heartbeat** (tabela `unit_presence`, gravado a cada 10s).
  Se a unidade ainda está batendo, o banco recusa a mudança. Cliente com visão
  velha não tira ninguém que está trabalhando.
- Isso só empurra pra `Off Duty`, nunca pro contrário: quem se marca disponível
  na mão não é sobrescrito enquanto estiver conectado.

Sair pelo **Sign Out** já marca `Off Duty` na hora, sem esperar. E se o *último*
a sair for justamente quem fechou a aba, não sobra ninguém pra reparar — aí a
próxima pessoa que abrir o app faz a varredura (`reap_stale_units`, 3 minutos sem
heartbeat).

---

## Quem pode fazer o quê

| | Staff / Admin | TSS / RRT |
|---|---|---|
| Ver board, roster e log | ✅ | ✅ |
| Quick Deploy / abrir chamada | ✅ | — |
| Avançar status, editar, fechar chamada | ✅ | — |
| Designar ou liberar outras unidades | ✅ | — |
| Entrar / sair de plantão | ✅ | ✅ |
| Se liberar de uma chamada | ✅ | ✅ |
| Ver o mapa e escolher local por ele | ✅ | ✅ |
| Criar traçado, desenhar, criar pins, trocar o fundo | ✅ | — |
| Definir qual traçado está ativo | ✅ | — |
| Mudar o Race Status | só Admin | — |
| Aprovar cadastros, definir papéis | só Admin | — |

TSS e RRT são as unidades que **são despachadas**, então pra elas o board é
somente leitura — a barra de Quick Deploy nem é renderizada.

Isso é garantido por RLS no banco (`public.is_dispatcher()`), não só escondendo
botão. Vale mesmo contra quem chamar a API direto.

### Duas travas contra se trancar pra fora

1. **Admin não muda o próprio papel.** Os botões ficam desabilitados na sua
   linha. Foi assim que o painel sumiu uma vez: o único admin se rebaixou.
2. **O banco recusa remover o último admin.** Promova outro antes de sair.

O SQL Editor do Supabase passa por cima das duas de propósito — é a porta dos
fundos, ver [Receitas de SQL](#receitas-de-sql).

---

## Stack e custo

- **Next.js 15** (App Router) + TypeScript + Tailwind v4
- **Supabase** — Postgres, autenticação e Realtime
- **Vercel** — hospedagem

Tudo em plano gratuito, sem cartão de crédito. Só duas dependências de runtime
(`@supabase/supabase-js` e `@supabase/ssr`).

**PWA:** dá pra instalar no celular ("Adicionar à tela de início") e abre em tela
cheia. O service worker é *network-only* de propósito — cache num painel ao vivo
seria pior que não ter nada.

---

## Estrutura do projeto

```
app/
  layout.tsx              tema, PWA, service worker
  login/                  entrar e cadastrar
  pending/                tela de "aguardando aprovação"
  auth/callback/          link de confirmação de email
  (app)/
    layout.tsx            trava de acesso + carrega o perfil
    page.tsx              Dispatch Board (tela principal)
    roster/               Duty Roster
    map/                  Track Map (editor pra staff, leitura pro resto)
    log/                  Incident Log
    admin/                Admin Panel

components/
  OpsProvider.tsx         ⭐ o coração: estado + realtime + presença + mutações
  AppShell.tsx            cabeçalho, navegação, toggle de plantão
  RaceStatusBanner.tsx    faixa de status da corrida (+ controle do admin)
  DispatchAlert.tsx       faixa "you are dispatched" + botão de mudo
  CallCard.tsx            card de chamada (unidades + recorte do mapa)
  UnitsPanel.tsx          painel de unidades
  QuickDeployBar.tsx      os cinco botões
  NewCallModal.tsx        fluxo de nova chamada
  LocationPicker.tsx      texto, sugestões e o mapa pra escolher local
  map/
    MapCanvas.tsx         o mapa em SVG: fundo, traçado, pins, pan/zoom
    MapThumb.tsx          recorte estático do mapa, pros cards do board
    MapEditor.tsx         traçados, desenho e pins (staff/admin)

lib/
  supabase/               clientes de browser, servidor e middleware
  constants.ts            tipos de incidente, cores, estados de corrida, locais
  permissions.ts          quem pode despachar, desenhar o mapa e mudar o status
  map.ts                  geometria do mapa (grade, pin próximo, recorte)
  sound.ts                o bipe de despacho, sintetizado com WebAudio
  types.ts                tipos do banco

supabase/schema.sql       ⭐ o banco inteiro
middleware.ts             sessão + redirecionamento
```

**Duas coisas que valem entender do desenho:**

**Um canal só de realtime.** [`OpsProvider.tsx`](components/OpsProvider.tsx) faz
uma busca inicial e abre **um** canal escutando `calls`, `call_units`,
`profiles` e `race_status`. Todas as telas leem desse mesmo estado — nenhuma
página abre a própria assinatura nem refaz busca ao navegar. As mutações são
otimistas: a tela reage no mesmo quadro do toque e o realtime reconcilia depois.

O mapa (`tracks`, `map_markers`, `map_config`) entra no mesmo canal, porque o
board precisa dele pra desenhar o recorte em cada card. A única exceção é um canal
separado de **presença**, que é o que detecta quem sumiu.

**A lógica pesada está no banco, não no cliente.** Designar unidade, liberar
unidade ao fechar chamada, promover o primeiro usuário a admin — tudo é *trigger*
em [`supabase/schema.sql`](supabase/schema.sql). Assim todos os clientes veem
exatamente o mesmo estado, independente de quem fez a ação.

---

## Configuração inicial

Só precisa fazer uma vez. **Se o site já está funcionando, pule.**

Crie um projeto em [supabase.com/dashboard](https://supabase.com/dashboard) — o
plano grátis dá conta. Os links de dashboard deste README usam `/project/_/`, que
o Supabase resolve pro **seu** projeto quando você está logado.

### 1. Aplicar o schema

Abra o [SQL Editor](https://supabase.com/dashboard/project/_/sql/new),
cole **todo** o [`supabase/schema.sql`](supabase/schema.sql) e rode.

O arquivo é idempotente: pode rodar de novo quantas vezes quiser, não apaga
tabela nem perde dado. É assim que se aplica qualquer mudança de regra.

> ⚠️ O Supabase roda tudo numa transação só. **Se uma linha falhar, o arquivo
> inteiro é desfeito** e parece que nada aconteceu. Sempre confira o resultado —
> ver [verificar se o schema está aplicado](#verificar-se-o-schema-está-aplicado).

**Se o site já estava no ar antes de agosto/2026, você precisa rodar o arquivo de
novo** — mapa, race status, alerta de despacho e a saída automática de plantão
dependem de tabelas novas. Rodar de novo é seguro (nada é apagado). O que entra:

| Novo | Pra quê |
|---|---|
| `unit_presence` | heartbeat de quem está conectado (fora do realtime de propósito) |
| `race_status` | uma linha só, o estado da corrida |
| `tracks` | um traçado por linha: nome, imagem de fundo, proporção e o desenho |
| `map_config` | uma linha só: qual traçado está ativo |
| `map_markers` | os pins nomeados, cada um preso a um traçado |
| `calls.location_x` / `location_y` / `track_id` | onde a chamada é no mapa, não só o nome |
| `mark_unit_off_duty()` / `reap_stale_units()` | tiram de plantão quem sumiu |
| bucket `track-map` | onde a imagem de fundo é hospedada |

> Se você chegou a rodar a versão de mapa único (`track_layout`), o arquivo migra
> sozinho: o que estava desenhado vira um traçado chamado **Main Circuit**, já
> ativo e com os pins antigos presos nele, e a tabela velha é removida. Não precisa
> refazer nada à mão.

### 2. Desligar confirmação por email

[Authentication → Providers → Email](https://supabase.com/dashboard/project/_/auth/providers):

- **Enable Sign Up** → ligado
- **Confirm email** → **desligado**

O servidor de email grátis do Supabase entrega ~2 emails por hora. Com
confirmação ligada, sua staff trava no cadastro. O acesso já é controlado por
aprovação de admin, então a confirmação não acrescenta nada aqui.

### 3. Apontar as URLs

[Authentication → URL Configuration](https://supabase.com/dashboard/project/_/auth/url-configuration):

- **Site URL:** a URL do seu deploy, ex. `https://seu-projeto.vercel.app`
- **Redirect URLs:** `https://seu-projeto.vercel.app/auth/callback`
  e `http://localhost:3000/auth/callback`

Sem isso, o link de login abre no endereço errado depois de autenticar.

### 4. Criar a primeira conta

**Cadastre-se antes de todo mundo.** Um trigger transforma a **primeira** conta
em admin automaticamente — senão não existiria ninguém pra aprovar ninguém.

Todos os seguintes caem como **Pending** e ficam numa tela de espera até você
abrir o **Admin** e dar um time (Staff / TSS / RRT / Admin). Preencha o
**callsign** de cada um: é esse nome que aparece nos cards e no painel de
unidades — sem ele, a lista fica cheia de pedaço de email.

---

## Rodar localmente

Na pasta do projeto:

```bash
npm install
```

Copie o `.env.example` para `.env.local` e preencha com as chaves do **seu**
projeto:

```bash
cp .env.example .env.local
```

Os dois valores estão em [Project Settings → Data
API](https://supabase.com/dashboard/project/_/settings/api) — a URL do projeto e
a *publishable key*. O `.env.local` fica de fora do Git de propósito
(`.gitignore`); cada pessoa usa as próprias chaves.

```bash
npm run dev
```

Abre em http://localhost:3000.

> A chave `sb_publishable_…` é feita pra ficar no navegador — substitui a antiga
> "anon key". Quem protege os dados é o RLS, e é por isso que o schema não é
> opcional.

**Local serve pra testar, não pra usar numa corrida:** só funciona com o terminal
aberto, e o celular da staff não alcança `localhost`. O banco é o mesmo nos dois
casos, então nada se perde na transição.

Pra parar: `Ctrl+C` na janela, ou `npx kill-port 3000` se travar.

---

## Publicar mudanças

Na pasta do projeto, pelo **Prompt de Comando** (cmd):

```bash
npx vercel --prod
```

Só isso. O código local é enviado, buildado e publicado no mesmo link.

As variáveis de ambiente já estão cadastradas na Vercel (Production, Preview e
Development). Pra conferir:

```bash
npx vercel env ls
```

> Se estiver no **PowerShell** e der erro de execução de scripts, use `npx.cmd`
> no lugar de `npx` — ver [Problemas comuns](#problemas-comuns).

### Tirar do ar

O site **não faz requests sozinho** — sem ninguém acessando, o consumo é zero.
Não há motivo real pra desligar. Mas se quiser:

- **Pausar o banco:** [Settings → General](https://supabase.com/dashboard/project/_/settings/general)
  → **Pause project**. Nenhum dado se perde, volta com um clique em Restore.
- **Fechar pro público sem apagar:** Vercel → Settings → Deployment Protection →
  **Vercel Authentication**. Só quem estiver logado na sua conta abre.
- **Apagar a hospedagem:** Vercel → Settings → General → Delete Project. O código
  continua na sua pasta; pra republicar, `npx vercel --prod` e **cadastrar as
  variáveis de ambiente de novo** (elas somem junto).

---

## Receitas de SQL

Todos rodam no [SQL Editor](https://supabase.com/dashboard/project/_/sql/new).

**Por que estes comandos funcionam aqui e não pelo site:** o SQL Editor roda como
dono do banco, então passa por cima do RLS e das travas de admin. É a porta dos
fundos legítima — guarde-a pra quando ficar trancado pra fora.

### Ver todas as contas e seus papéis

```sql
select email, role, callsign, duty_status from public.profiles order by role;
```

### Se promover a admin (destravar o painel)

```sql
update public.profiles set role = 'admin' where email = 'seu@email.com';
```

Recarregue o site com `Ctrl+Shift+R`. A aba **Admin** volta.

### Criar um perfil que o trigger não criou

Acontece se a conta foi criada **antes** do schema ser aplicado: ela existe no
login mas não tem perfil, e fica presa em "Awaiting approval" pra sempre.

```sql
insert into public.profiles (id, email, display_name, role)
select id, email, split_part(email, '@', 1), 'admin'
from auth.users
where email = 'seu@email.com'
on conflict (id) do update set role = 'admin';
```

### Trocar uma senha sem depender de email

```sql
update auth.users
set encrypted_password = extensions.crypt('NovaSenha123', extensions.gen_salt('bf'))
where email = 'seu@email.com';
```

Instantâneo, não manda email nenhum.

### Apagar todos os cadastros e recomeçar

```sql
delete from auth.users;
truncate public.calls restart identity cascade;
```

A primeira linha apaga todas as contas — os perfis somem junto, por cascata. A
segunda limpa as chamadas e faz a numeração voltar pra **Call #1**.

Depois disso, a próxima conta a se cadastrar vira admin de novo.

> Só funciona direito com o schema já aplicado. Sem ele, você recadastra e cai na
> mesma armadilha do "Awaiting approval" sem admin.

### Verificar se o schema está aplicado

```sql
select proname from pg_proc
where proname in ('my_role', 'is_approved', 'is_admin', 'is_dispatcher',
                  'mark_unit_off_duty', 'reap_stale_units')
order by proname;

select table_name from information_schema.tables
where table_schema = 'public'
order by table_name;
```

A primeira tem que voltar **as seis linhas**; a segunda, oito tabelas (`calls`,
`call_units`, `map_config`, `map_markers`, `profiles`, `race_status`, `tracks`,
`unit_presence`). Se aparecer `track_layout`, a migração pra múltiplos traçados
não rodou; faltando qualquer outra, o schema está numa versão antiga — rode o
`supabase/schema.sql` de novo.

### Arquivar chamadas antigas

O app carrega as 1000 chamadas mais recentes. É muito mais que uma temporada
inteira, mas se um dia chegar perto:

```sql
delete from public.calls where closed_at < now() - interval '6 months';
```

### Ver o movimento do board

```sql
select
  date_trunc('day', created_at) as dia,
  incident_type,
  count(*) as total,
  round(avg(extract(epoch from (closed_at - created_at)) / 60)::numeric, 1) as media_min
from public.calls
where closed_at is not null
group by 1, 2
order by 1 desc, 3 desc;
```

Chamadas por dia e por tipo, com tempo médio de resolução em minutos.

---

## Problemas comuns

### `Cannot find module './543.js'` (ou outro número)

Cache de build corrompido — acontece quando `npm run build` roda com o
`npm run dev` ligado, porque os dois escrevem na mesma pasta `.next`. Não tem
nada a ver com o seu código.

```bash
rm -rf .next; npm run dev
```

### `npx : O arquivo npx.ps1 não pode ser carregado`

Trava do Windows contra scripts `.ps1`. Duas saídas:

**Sem mexer em nada** — use o executável direto:

```bash
npx.cmd vercel --prod
```

Vale pro npm também: `npm.cmd run dev`. Ou simplesmente use o **Prompt de
Comando** (cmd) em vez do PowerShell, onde isso não acontece.

**Resolver de vez** — libera scripts locais só pro seu usuário:

```bash
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

Reversível com `Set-ExecutionPolicy -Scope CurrentUser Undefined`.

### O site publicado dá erro 500

Faltam as variáveis de ambiente na Vercel. Confira:

```bash
npx vercel env ls
```

Tem que listar `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
nos três ambientes. Se faltar, cadastre e **republique** — essas chaves entram no
código durante o build, então salvar sozinho não conserta:

```bash
npx vercel --prod
```

### "Email signups are disabled" ao criar conta

O provedor de email está com cadastro desligado. Ligue em
[Authentication → Providers → Email](https://supabase.com/dashboard/project/_/auth/providers)
→ **Enable Sign Up**.

### A aba Admin sumiu

Sua conta não está mais como `admin`. Use
[se promover a admin](#se-promover-a-admin-destravar-o-painel).

### TSS/RRT conseguem despachar

O schema está desatualizado. Confira com
[verificar se o schema está aplicado](#verificar-se-o-schema-está-aplicado) e
rode o `supabase/schema.sql` de novo.

### O site aparece quebrado depois de semanas parado

O Supabase pausa projetos gratuitos após ~1 semana sem nenhum acesso. Entre em
[Settings → General](https://supabase.com/dashboard/project/_/settings/general)
e clique em **Restore**. Nada se perde.

### Remover um usuário não apaga o login dele

O botão **Remove** no Admin apaga o perfil e corta todo o acesso, mas a conta
continua existindo no Supabase. Pra apagar de vez:
[Authentication → Users](https://supabase.com/dashboard/project/_/auth/users).

### Alguém fechou a aba e continua "Available"

Duas causas prováveis, nessa ordem:

1. **Schema desatualizado** — sem `unit_presence` e `mark_unit_off_duty` nada
   disso funciona. Confira em
   [verificar se o schema está aplicado](#verificar-se-o-schema-está-aplicado).
2. **Não sobrou ninguém online pra reparar.** Quem some não consegue escrever no
   próprio perfil, então quem detecta é quem ficou. Se a pessoa era a última
   conectada, a marcação acontece quando o próximo abrir o app. É por desenho.

Pra forçar na mão, pelo SQL Editor:

```sql
update public.profiles set duty_status = 'off_duty' where duty_status <> 'off_duty';
```

### O alerta de despacho não toca

Na ordem:

1. **O 🔔 no cabeçalho está como 🔕?** O mudo é por aparelho, guardado no próprio
   celular — mutar no computador não muta no telefone e vice-versa.
2. **O navegador ainda não deixou.** Som só é liberado depois que você encosta na
   tela pelo menos uma vez naquela aba. A faixa avisa quando é esse o caso, e o
   botão Acknowledge já libera pras próximas.
3. **Você designou a si mesmo.** Nesse caso é de propósito que fique quieto.
4. **iPhone não vibra.** iOS não expõe `navigator.vibrate` pra site nenhum; o som
   e a faixa funcionam normalmente.

### O card mostra o local mas não mostra o mapa

A chamada foi aberta com o local **digitado**, não escolhido no mapa, e o texto
não bate com nenhum pin. Corrija o local pelo card (abra a chamada e edite o
campo): digitar exatamente o nome de um pin já recoloca o mapa. Chamadas antigas,
abertas antes dessa versão, se encaixam no mesmo caso.

### Upload da imagem do mapa falha

O bucket `track-map` é criado pelo `supabase/schema.sql` — se o arquivo não foi
rodado depois de agosto/2026, ele não existe. Confira em
[Storage](https://supabase.com/dashboard/project/_/storage/buckets).
Enquanto isso dá pra colar uma URL de imagem no lugar do upload, que funciona
sem Storage nenhum.

---

## Limites dos planos grátis

| | Limite grátis | Uso esperado |
|---|---|---|
| Conexões simultâneas (Realtime) | ~200 | 20 pessoas numa corrida |
| Mensagens Realtime/mês | ~2 milhões | ~10 mil por corrida |
| Tamanho do banco | 500 MB | uma chamada ocupa ~200 bytes |
| Tráfego Supabase/mês | ~5 GB | dezenas de MB |
| Tráfego Vercel/mês | ~100 GB | o app todo tem 180 KB |

Seriam necessárias ~200 corridas por mês pra encostar no teto de mensagens. Não é
o tipo de app que estoura cota — são textos curtos, não mídia.

**Dois pontos de atenção reais:**

1. **O Supabase pausa após ~1 semana sem acesso.** O mais provável de te pegar,
   entre temporadas. Despausar é um clique, não perde nada.
2. **O plano Hobby da Vercel é para uso não-comercial.** Staff voluntária de
   servidor de Roblox se encaixa. Se a LBracing começar a vender qualquer coisa,
   aí tecnicamente pediria o plano pago.

Nenhum dos dois cobra de surpresa: não há cartão cadastrado. Se estourar, o
serviço limita até o mês virar e você decide se quer pagar.

Valores atuais em [supabase.com/pricing](https://supabase.com/pricing) e
[vercel.com/pricing](https://vercel.com/pricing).

---

## O que não foi construído

Deixado de fora de propósito, conforme o briefing original:

- **Webhook do Discord** — postar deploys automaticamente num canal. O ponto
  natural é um trigger no `calls` chamando `net.http_post`, ou uma rota
  `/api/calls` na frente do `createCall`.
- **Chat interno / mural de recados**
- **Calendário de escalas**
- **Dashboard de estatísticas** — `calls.created_at` e `calls.closed_at` já são
  gravados, então o dado está lá quando quiser (a
  [receita de SQL acima](#ver-o-movimento-do-board) já dá um gostinho).
