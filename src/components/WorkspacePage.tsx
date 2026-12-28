import { HistoricoView, PerfisView, RelatoriosGerenciaisView, UsuariosView } from "./AdminViews";
import { DashboardView } from "./DashboardView";
import {
  FluxoCaixaView,
  LancamentosView,
  PagamentosInscricoesView,
  ReembolsosView,
  RelatoriosFinanceirosView,
} from "./FinanceViews";
import { GenericCrudView } from "./GenericCrudView";
import { ClubesView, DirigentesView } from "./InstitutionalPeopleViews";
import { EntidadesView, FiliacoesView, ParceirosView } from "./InstitutionalViews";
import {
  AtletasView,
  CircuitosView,
  EventosView,
  InscricoesView,
  ModalidadesView,
  RankingsView,
  ResultadosView,
} from "./SportsViews";
import { CategoriasView, EquipesView } from "./SportsCatalogViews";
import { getEntityName, todayIso } from "../domain";

import type { Database, PageId } from "../types";
import { demoDatabase, emptyDatabase } from "../storage";

interface WorkspacePageProps {
  page: PageId;
  db: Database;
  selectedEntity: string;
  actorName: string;
  setDb: (updater: Database | ((previous: Database) => Database)) => void;
  notify: (message: string) => void;
  onNavigate: (page: PageId) => void;
  onSelectEntity: (id: string) => void;
}

export function WorkspacePage({
  page, db, selectedEntity, actorName, setDb, notify, onNavigate, onSelectEntity,
}: WorkspacePageProps) {
    const shared = { db, selectedEntity, actorName, setDb, notify };

    switch (page) {
      // Administração geral
      case "dashboard":
        return (
          <DashboardView
            db={db}
            selectedEntity={selectedEntity}
            onNavigate={onNavigate}
            onLoadDemo={() => {
              setDb(demoDatabase());
              onSelectEntity("");
              notify("Dados completos de demonstração carregados.");
            }}
            onResetEmpty={() => {
              if (window.confirm("Limpar todos os registros locais do navegador?")) {
                setDb(emptyDatabase());
                onSelectEntity("");
                notify("Base local limpa.");
              }
            }}
          />
        );
      case "usuarios":
        return <UsuariosView {...shared} />;
        /* Legacy generic users view:
        return (
          <GenericCrudView
            {...shared}
            collection="usuarios"
            idPrefix="usr"
            title="Usuários"
            singular="usuário"
            description="Contas de acesso associadas a perfis de gestão e entidades específicas."
            icon="userCog"
            titleKey="nome"
            fields={[
              { key: "nome", label: "Nome", required: true },
              { key: "email", label: "E-mail", type: "email", required: true },
              {
                key: "perfilId",
                label: "Perfil de gestão",
                type: "select",
                required: true,
                options: (d) => d.perfis.map((p) => ({ id: p.id, label: p.nome })),
                display: (v, _r, d) => getProfileName(d, String(v || "")),
              },
              {
                key: "entidadeIds",
                label: "Entidades permitidas",
                type: "multi",
                options: (d) => d.entidades.map((e) => ({ id: e.id, label: `${e.sigla} · ${e.nome}` })),
                display: (v, _r, d) =>
                  Array.isArray(v) && v.length
                    ? v.map((id) => d.entidades.find((e) => e.id === id)?.sigla || id).join(", ")
                    : "Todas (Plataforma)",
              },
              {
                key: "situacao",
                label: "Situação",
                type: "select",
                defaultValue: "Ativo",
                options: () => ["Ativo", "Convidado", "Bloqueado"].map((s) => ({ id: s, label: s })),
              },
            ]}
          />
        );
        */
      case "perfis":
        return <PerfisView {...shared} />;
      case "historico":
        return <HistoricoView db={db} selectedEntity={selectedEntity} />;
      case "relatorios-gerenciais":
        return <RelatoriosGerenciaisView db={db} selectedEntity={selectedEntity} />;

      // Gestão institucional
      case "entidades":
        return (
          <EntidadesView
            {...shared}
            onSelectEntity={onSelectEntity}
            onNavigate={onNavigate}
          />
        );
      case "dirigentes":
        return <DirigentesView {...shared} />;
      case "clubes":
        return <ClubesView {...shared} onNavigate={onNavigate} />;
      case "filiacoes":
        return <FiliacoesView {...shared} />;
      case "parceiros":
        return <ParceirosView {...shared} />;

      // Gestão esportiva
      case "modalidades":
        return <ModalidadesView {...shared} />;
      case "categorias":
        return <CategoriasView {...shared} />;
      case "atletas":
        return <AtletasView {...shared} />;
      case "equipes":
        return <EquipesView {...shared} />;
      case "eventos":
        return <EventosView {...shared} />;
      case "inscricoes":
        return <InscricoesView {...shared} />;
      case "resultados":
        return <ResultadosView {...shared} />;
      case "rankings":
        return <RankingsView {...shared} />;
      case "circuitos":
        return <CircuitosView {...shared} />;

      // Gestão financeira
      case "receitas":
        return <LancamentosView {...shared} mode="receitas" />;
      case "despesas":
        return <LancamentosView {...shared} mode="despesas" />;
      case "contas-receber":
        return <LancamentosView {...shared} mode="contas-receber" />;
      case "contas-pagar":
        return <LancamentosView {...shared} mode="contas-pagar" />;
      case "pagamentos":
        return <PagamentosInscricoesView {...shared} />;
      case "reembolsos":
        return <ReembolsosView {...shared} />;
      case "fluxo-caixa":
        return <FluxoCaixaView db={db} selectedEntity={selectedEntity} />;
      case "relatorios-financeiros":
        return <RelatoriosFinanceirosView db={db} selectedEntity={selectedEntity} />;

      // Gestão do portal
      case "noticias":
        return (
          <GenericCrudView
            {...shared}
            collection="noticias"
            idPrefix="not"
            entityKey="entidadeId"
            allowGlobalEntity
            title="Notícias"
            singular="notícia"
            description="Publicações editoriais, cobertura de eventos e comunicados oficiais."
            icon="news"
            titleKey="titulo"
            fields={[
              { key: "titulo", label: "Título", required: true },
              {
                key: "entidadeId",
                label: "Entidade",
                type: "select",
                options: (d) => d.entidades.map((e) => ({ id: e.id, label: e.nome })),
                display: (v, _r, d) => getEntityName(d, String(v || "")),
              },
              {
                key: "categoria",
                label: "Categoria",
                type: "select",
                defaultValue: "Geral",
                options: () => ["Geral", "Eventos", "Resultados", "Comunicado", "Institucional"].map((s) => ({ id: s, label: s })),
              },
              { key: "autor", label: "Autor", defaultValue: actorName },
              { key: "dataPublicacao", label: "Data", type: "date", defaultValue: todayIso },
              { key: "destaque", label: "Exibir como destaque", type: "checkbox" },
              { key: "resumo", label: "Resumo / Conteúdo", type: "textarea", required: true },
              {
                key: "situacao",
                label: "Situação",
                type: "select",
                defaultValue: "Rascunho",
                options: () => ["Rascunho", "Publicado", "Arquivado"].map((s) => ({ id: s, label: s })),
              },
            ]}
          />
        );
      case "banners":
        return (
          <GenericCrudView
            {...shared}
            collection="banners"
            idPrefix="ban"
            entityKey="entidadeId"
            allowGlobalEntity
            title="Banners"
            singular="banner"
            description="Destaques visuais, posicionamento e vigência de exibição no portal."
            icon="image"
            titleKey="titulo"
            fields={[
              { key: "titulo", label: "Título", required: true },
              {
                key: "entidadeId",
                label: "Entidade",
                type: "select",
                options: (d) => d.entidades.map((e) => ({ id: e.id, label: e.nome })),
                display: (v, _r, d) => getEntityName(d, String(v || "")),
              },
              {
                key: "posicao",
                label: "Posição",
                type: "select",
                defaultValue: "Topo principal",
                options: () => ["Topo principal", "Meio da página", "Lateral", "Calendário"].map((s) => ({ id: s, label: s })),
              },
              { key: "linkDestino", label: "Link de destino", placeholder: "/eventos/..." },
              { key: "inicioExibicao", label: "Início exibição", type: "date", defaultValue: todayIso },
              { key: "fimExibicao", label: "Fim exibição", type: "date" },
              { key: "ordem", label: "Ordem", type: "number", defaultValue: 1 },
              {
                key: "situacao",
                label: "Situação",
                type: "select",
                defaultValue: "Ativo",
                options: () => ["Ativo", "Agendado", "Inativo"].map((s) => ({ id: s, label: s })),
              },
            ]}
          />
        );
      case "documentos":
        return (
          <GenericCrudView
            {...shared}
            collection="documentos"
            idPrefix="doc"
            entityKey="entidadeId"
            allowGlobalEntity
            title="Documentos"
            singular="documento"
            description="Regulamentos, estatutos, editais, atas e boletins técnicos."
            icon="folder"
            titleKey="titulo"
            fields={[
              { key: "titulo", label: "Título do documento", required: true },
              {
                key: "entidadeId",
                label: "Entidade",
                type: "select",
                options: (d) => d.entidades.map((e) => ({ id: e.id, label: e.nome })),
                display: (v, _r, d) => getEntityName(d, String(v || "")),
              },
              {
                key: "eventoId",
                label: "Evento vinculado",
                type: "select",
                options: (d) => d.eventos.map((e) => ({ id: e.id, label: e.nome })),
                display: (v, _r, d) => (v ? d.eventos.find((e) => e.id === String(v))?.nome || "—" : "—"),
              },
              {
                key: "categoria",
                label: "Tipo",
                type: "select",
                defaultValue: "Regulamento",
                options: () => ["Regulamento", "Estatuto", "Edital", "Ata", "Boletim", "Planilha", "Outro"].map((s) => ({ id: s, label: s })),
              },
              { key: "versao", label: "Versão", defaultValue: "v1.0" },
              { key: "dataPublicacao", label: "Data", type: "date", defaultValue: todayIso },
              {
                key: "visibilidade",
                label: "Visibilidade",
                type: "select",
                defaultValue: "Público",
                options: () => ["Público", "Filiados", "Interno"].map((s) => ({ id: s, label: s })),
              },
              { key: "arquivoUrl", label: "Link / Arquivo", hideInList: true },
              {
                key: "situacao",
                label: "Situação",
                type: "select",
                defaultValue: "Publicado",
                options: () => ["Publicado", "Rascunho", "Revogado"].map((s) => ({ id: s, label: s })),
              },
            ]}
          />
        );
      case "portal-parceiros":
        return <ParceirosView {...shared} portalMode onNavigate={onNavigate} />;
      case "notificacoes":
        return (
          <GenericCrudView
            {...shared}
            collection="notificacoes"
            idPrefix="ntf"
            entityKey="entidadeId"
            allowGlobalEntity
            title="Notificações"
            singular="notificação"
            description="Comunicados segmentados por público-alvo e canal de envio."
            icon="bell"
            titleKey="titulo"
            fields={[
              { key: "titulo", label: "Título", required: true },
              {
                key: "entidadeId",
                label: "Entidade",
                type: "select",
                options: (d) => d.entidades.map((e) => ({ id: e.id, label: e.nome })),
                display: (v, _r, d) => getEntityName(d, String(v || "")),
              },
              {
                key: "publicoAlvo",
                label: "Público-alvo",
                type: "select",
                defaultValue: "Todos",
                options: () => ["Todos", "Atletas", "Clubes", "Dirigentes", "Inscritos do evento"].map((s) => ({ id: s, label: s })),
              },
              {
                key: "canal",
                label: "Canal",
                type: "select",
                defaultValue: "Painel",
                options: () => ["Painel", "E-mail", "WhatsApp", "Todos"].map((s) => ({ id: s, label: s })),
              },
              { key: "dataEnvio", label: "Data", type: "date", defaultValue: todayIso },
              { key: "mensagem", label: "Mensagem", type: "textarea", required: true },
              {
                key: "situacao",
                label: "Situação",
                type: "select",
                defaultValue: "Rascunho",
                options: () => ["Rascunho", "Agendada", "Enviada"].map((s) => ({ id: s, label: s })),
              },
            ]}
          />
        );
      case "atendimento":
        return (
          <GenericCrudView
            {...shared}
            collection="atendimentos"
            idPrefix="atd"
            entityKey="entidadeId"
            allowGlobalEntity
            title="Atendimento"
            singular="chamado"
            description="Central de protocolos, solicitações e suporte a atletas, clubes e dirigentes."
            icon="message"
            titleKey="assunto"
            autoGenerate={(draft, d) => ({
              ...draft,
              protocolo:
                draft.protocolo ||
                `SPF-${new Date().getFullYear()}-${String(d.atendimentos.length + 1).padStart(3, "0")}`,
            })}
            fields={[
              { key: "assunto", label: "Assunto", required: true },
              { key: "protocolo", label: "Protocolo (automático)", placeholder: "Gerado ao salvar" },
              {
                key: "entidadeId",
                label: "Entidade",
                type: "select",
                options: (d) => d.entidades.map((e) => ({ id: e.id, label: e.nome })),
                display: (v, _r, d) => getEntityName(d, String(v || "")),
              },
              { key: "solicitante", label: "Solicitante", required: true },
              { key: "email", label: "E-mail", type: "email" },
              {
                key: "categoria",
                label: "Categoria",
                type: "select",
                defaultValue: "Inscrição",
                options: () => ["Inscrição", "Pagamento", "Filiação", "Resultado", "Técnico", "Outro"].map((s) => ({ id: s, label: s })),
              },
              {
                key: "prioridade",
                label: "Prioridade",
                type: "select",
                defaultValue: "Média",
                options: () => ["Baixa", "Média", "Alta"].map((s) => ({ id: s, label: s })),
              },
              { key: "responsavel", label: "Responsável" },
              { key: "dataAbertura", label: "Abertura", type: "date", defaultValue: todayIso },
              { key: "mensagem", label: "Mensagem", type: "textarea", required: true },
              {
                key: "situacao",
                label: "Situação",
                type: "select",
                defaultValue: "Aberto",
                options: () => ["Aberto", "Em análise", "Aguardando retorno", "Resolvido"].map((s) => ({ id: s, label: s })),
              },
            ]}
          />
        );
    }
}
