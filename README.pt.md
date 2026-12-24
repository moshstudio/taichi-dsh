<h1 align="center">
  <img src="docs/images/readme-logo-black-rounded.svg" width="64" alt="太极-dsh" valign="middle" />
  太极-dsh
</h1>

<p align="center">
  <strong>太极-dsh</strong> é um aplicativo Agent para desktop multiplataforma mantido por 陌上网络 sobre o DeepSeek Harness.<br />
  Site：<a href="https://moshangwangluo.com">moshangwangluo.com</a> ·
  Código：<a href="https://github.com/moshstudio/taichi-dsh">github.com/moshstudio/taichi-dsh</a>
</p>

<p align="center">
  <a href="README.md">简体中文</a> · <a href="README.en.md">English</a> · <a href="README.ja.md">日本語</a> · <a href="README.ru.md">Русский</a> · <a href="README.es.md">Español</a> · <a href="README.pt.md">Português</a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="Licença: MIT" src="https://img.shields.io/badge/License-MIT-171513.svg" /></a>
  <img alt="macOS" src="https://img.shields.io/badge/macOS-Apple%20Silicon%20%7C%20Intel-171513.svg" />
  <img alt="Windows" src="https://img.shields.io/badge/Windows-x64-171513.svg" />
</p>

Baseado no DeepSeek Harness, com conta e gateway de modelos, mercado de plugins, estúdio de imagem e vídeo, modelos de Word / Excel / PPT, busca na web, recuperação de inicialização e Workbench.

## Download e atualizações

As instalações de macOS e Windows verificam atualizações automaticamente. Uma versão pode ser aberta primeiro para uma parte das instalações e depois para todas.

No Windows, o aplicativo baixa o instalador e reinicia somente depois do seu consentimento. No macOS, ele abre o link de download e não substitui o aplicativo no lugar. Os instaladores publicados também vão para [GitHub Releases](https://github.com/moshstudio/taichi-dsh/releases). Use [Issues](https://github.com/moshstudio/taichi-dsh/issues) para erros e contribuições.

## O que o 太极-dsh acrescenta

O DeepSeek Harness fornece o Agent Runtime, a Web UI e o acesso básico a modelos. O 太极-dsh acrescenta:

- **Conta e gateway de modelos**: entre com uma conta 太极 e conecte o gateway. A página oficial de conta permanece desligada.
- **Mercado de plugins**: o `taichi-dshmarket` integrado navega, instala, atualiza e ativa ou desativa plugins. O catálogo é fornecido pelo gateway 太极. Ele foi adaptado do [dsh-market](https://github.com/dsh-market/dsh-market) v1.77.1 e pode conviver com o pacote comunitário da mesma origem.
- **Imagem e vídeo**: texto para imagem, imagem para imagem, texto para vídeo e imagem para vídeo, além de tela infinita, galeria, modelos de prompt, conjuntos de comércio e prova de roupa.
- **Busca na web**: busca e obtenção de páginas pelo gateway 太极.
- **Modelos de Office**: modelos nativos de Word, pastas de exemplo de Excel e modelos PPT editáveis para criar DOCX, XLSX e PPTX. Python e as dependências de Office vêm incluídos.
- **Recuperação**: diagnósticos de inicialização e interface, recuperação guiada, Modo de segurança e um Agent de reparo, para preservar sessões e configurações.
- **Workbench**: navegar, instalar pelo mercado ou importar localmente e abrir aplicativos que reutilizam as conversas do Harness.
- **Preset portáteis**: importar e exportar [pacotes `.dshpreset`](docs/preset-packages.md), com verificação de conflitos e avisos de confiança.
- **Celular**: parear pela barra lateral e continuar a sessão pela LAN ou por um túnel público opcional.
- **Experiência nativa**: início e encerramento do Harness, seletor de pastas do sistema, menus e janelas nativos, preservação de dados e verificação automática de atualizações.

## Suíte Office

Escolha o modo Word, Excel ou PPT, um modelo e os materiais para o Agent criar arquivos editáveis.

- **Word**: preserva o layout e os estilos nativos para avisos, atas e relatórios, com saída DOCX.
- **Excel**: organiza dados, análises e gráficos com pastas de exemplo, com saída XLSX.
- **PPT**: **16 modelos integrados e 192 layouts**, saída PPTX editável e importação de modelos pessoais. As prévias integradas são em inglês e há fontes em chinês. O idioma da prévia não determina o resultado.

Python e as dependências de Office estão incluídos. As instruções do modo de modelos PPT só se aplicam quando ele está ativo na sessão atual. O Modo de segurança não carrega Office nem PPT.

## Workbench

O Workbench combina interfaces de negócio com conversas do Agent.

Navegue, favorite e instale aplicativos pelo mercado ou importe um Workbench local. Depois de instalar ou atualizar, reinicie quando solicitado. Remover um Workbench preserva as sessões e os arquivos do projeto.

## Acesso pelo celular

Com a barra lateral aberta, escolha **Conectar telefone** para abrir o pareamento e ler o QR. Depois da conexão, o mesmo controle vira **Gerenciar conexão do telefone**. No Windows, **Conectar telefone…** também está no menu **Aplicativo** da barra de título. O menu **太极-dsh** do macOS não inclui esse item.

- No Wi-Fi, ler o código conecta na hora.
- No túnel de internet, digite a senha de 6 dígitos mostrada no computador. Por padrão ela é temporária: 5 minutos e só na memória. Uma senha duradoura só é criada se você autorizar na janela de conexão.

O Harness permanece em uma porta aleatória de `127.0.0.1`. O acesso do celular usa uma ponte pareada separada. O Cloudflare Quick Tunnel é o caminho longo usual. O Pinggy gratuito é a reserva quando o Cloudflare não está disponível (por exemplo, na China continental) e expira em cerca de 60 minutos. Desconectar o celular no desktop invalida a sessão móvel.

Se o Cloudflare não iniciar, o aplicativo tenta o Pinggy. Se o link do Cloudflare já aparecer, mas o celular não conseguir abri-lo, escolha **Can’t open? Try another link**.

## Modo de segurança e recuperação

Se um plugin de terceiros impedir a inicialização ou a renderização, o 太极-dsh o identifica com as evidências do Runtime e do frontend e abre uma recuperação guiada.

No macOS, escolha **Reiniciar em modo de segurança…** no menu **太极-dsh**. No Windows, escolha o mesmo item no menu **Aplicativo** da barra de título. O Modo de segurança bloqueia temporariamente plugins externos e mantém o Agent, as sessões, os modelos e os espaços de trabalho. Desative o plugin problemático e reinicie normalmente. Desativar não remove o plugin nem os dados.

A tela de recuperação procura atualizações compatíveis. O Modo de segurança também permite atualizar vários plugins de uma vez.

Se a interface normal não abrir, inicie o aplicativo com `--safe-mode`. No macOS:

```sh
open -a "太极-dsh" --args --safe-mode
```

## Dados locais e segurança

- Sessões e configurações ficam nos dados locais do usuário e são preservadas nas atualizações.
- O navegador lateral integrado é isolado dos privilégios do aplicativo; links externos comuns abrem no navegador do sistema.
- O celular é pareado pelo QR; pela internet também é exigida a senha do computador.
- Arquivos e comandos do Agent têm controles de permissão. Aprove ações sensíveis e instale apenas plugins confiáveis.

## Plataformas compatíveis

Os instaladores atuais não são assinados. O Windows não verifica o Authenticode. A integridade depende de HTTPS e do sha512 do feed genérico.

| Plataforma          | Distribuição            | Status                               |
| ------------------- | ----------------------- | ------------------------------------ |
| macOS Apple Silicon | DMG/ZIP                 | Compatível                           |
| macOS Intel         | DMG/ZIP                 | Compatível                           |
| Windows x64         | Instalador NSIS         | Compatível                           |
| Windows ARM64       | —                       | Não compatível atualmente            |
| Linux x64           | deb, qualificação local | Não é um canal oficial de publicação |

O Harness inclui dependências nativas, portanto cada instalador é compilado no sistema e na arquitetura correspondentes. A atualização automática e a reversão do aplicativo não estão disponíveis no Linux.

## Desenvolvimento e arquitetura

- [Guia de desenvolvimento](docs/development.md) — configuração, validação, patches e empacotamento nativo
- [Arquitetura](docs/architecture.md) — Runtime, dados, segurança, recuperação, celular e atualizações
- [Guia de lançamento](docs/release-runbook.md) — assinatura e controles de publicação
- [Formato de pacote Preset](docs/preset-packages.md) — contrato de Agent Preset portátil

Antes de enviar alterações, execute `npm test`, `npm run typecheck` e `npm run build`, e teste o fluxo afetado. Não inclua chaves de API reais em Issue, logs, capturas ou dados de teste.

## Licença

O 太极-dsh é distribuído sob a [Licença MIT](LICENSE) e é mantido por 陌上网络.

O DeepSeek Harness e suas dependências continuam sujeitos às respectivas licenças e políticas de marcas.
