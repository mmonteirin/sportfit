export type NavGroupId =
  | "institucional"
  | "esportiva"
  | "financeira"
  | "portal"
  | "administracao";

export type PageId =
  // Administração geral
  | "dashboard"
  | "usuarios"
  | "perfis"
  | "historico"
  | "relatorios-gerenciais"
  // Gestão institucional
  | "entidades"
  | "dirigentes"
  | "clubes"
  | "filiacoes"
  | "parceiros"
  // Gestão esportiva
  | "modalidades"
  | "categorias"
  | "atletas"
  | "equipes"
  | "eventos"
  | "inscricoes"
  | "resultados"
  | "rankings"
  | "circuitos"
  // Gestão financeira
  | "receitas"
  | "despesas"
  | "contas-receber"
  | "contas-pagar"
  | "pagamentos"
  | "reembolsos"
  | "fluxo-caixa"
  | "relatorios-financeiros"
  // Gestão do portal
  | "noticias"
  | "banners"
  | "documentos"
  | "portal-parceiros"
  | "notificacoes"
  | "atendimento";

export interface NavItem {
  id: PageId;
  label: string;
  description: string;
  icon: string;
  badge?: string;
}

export interface NavGroup {
  id: NavGroupId;
  label: string;
  items: NavItem[];
}

// --- Institutional ---
export type EntityStatus = "Ativa" | "Pendente" | "Inativa";
export interface Entidade {
  id: string;
  nome: string;
  sigla: string;
  tipo: "Entidade" | "Federação" | "Confederação" | "Liga" | "Organizador";
  documento: string;
  cidade: string;
  estado: string;
  email: string;
  telefone: string;
  site?: string;
  corTema: string;
  situacao: EntityStatus;
  observacoes?: string;
  criadoEm: string;
  logoUrl?: string;
}

export interface Dirigente {
  id: string;
  nome: string;
  entidadeId: string;
  cargo: string;
  email: string;
  telefone: string;
  inicioMandato: string;
  fimMandato?: string;
  situacao: "Ativo" | "Inativo" | "Afastado";
}

export type ClubOrganizationType = "Clube" | "Equipe (Escola, Universidade...)" | "Seleção Nacional" | "Seleção Regional";
export type ClubAccountType = "Corrente" | "Poupança" | "Pagamento" | "Salário";
export type ClubPixKeyType = "CPF" | "CNPJ" | "Telefone" | "E-mail" | "Chave aleatória (EVP)" | "Sem Chave" | "Usar Agência/Conta";

export interface ClubSectorEmail {
  id: string;
  setor: string;
  email: string;
}

export interface ClubBankDetails {
  instituicao: string;
  tipoConta: ClubAccountType | "";
  agencia: string;
  digitoAgencia: string;
  conta: string;
  digitoConta: string;
  tipoChavePix: ClubPixKeyType | "";
  chavePix: string;
}

export interface Clube {
  id: string;
  nome: string;
  sigla: string;
  documento: string;
  cidade: string;
  estado: string;
  responsavel: string;
  email: string;
  telefone: string;
  situacao: "Ativo" | "Pendente" | "Inativo";
  tipo?: ClubOrganizationType;
  organizacaoId?: string;
  pais?: string;
  paisEndereco?: string;
  ddiTelefone?: string;
  site?: string;
  instagram?: string;
  facebook?: string;
  cep?: string;
  endereco?: string;
  numero?: string;
  bairro?: string;
  complemento?: string;
  emailsSetoriais?: ClubSectorEmail[];
  razaoSocial?: string;
  inscricaoMunicipal?: string;
  inscricaoEstadual?: string;
  naturezaJuridica?: string;
  dataFundacao?: string;
  corDestaque?: string;
  licenca?: string;
  logoUrl?: string;
  dadosBancarios?: ClubBankDetails;
}

export type AffiliationStatus = "Ativo" | "Solicitado" | "Em revisão" | "Encerrado" | "Recusado";
export interface FiliacaoClube {
  id: string;
  entidadeId: string;
  clubeId: string;
  numeroRegistro: string;
  inicioVigencia: string;
  fimVigencia?: string;
  anuidadeValor: number;
  situacao: AffiliationStatus;
  observacoes?: string;
}

export type SportLinkStatus = "Aprovada" | "Solicitada" | "Em revisão" | "Suspensa";
export interface VinculoModalidade {
  id: string;
  entidadeId: string;
  modalidadeId: string;
  dataSolicitacao: string;
  dataAprovacao?: string;
  aprovadoPor?: string;
  regrasLocais?: string;
  situacao: SportLinkStatus;
}

export interface Parceiro {
  id: string;
  nome: string;
  entidadeId: string; // "" means global / platform-wide
  tipo: "Patrocinador" | "Parceiro institucional" | "Apoiador" | "Fornecedor";
  cota: "Master" | "Ouro" | "Prata" | "Bronze" | "Apoio";
  contato: string;
  email: string;
  site?: string;
  valorCota?: number;
  inicioContrato: string;
  fimContrato?: string;
  exibirNoPortal: boolean;
  destaquePortal: boolean;
  ordemPortal: number;
  situacao: "Ativo" | "Negociação" | "Encerrado";
}

// --- Sports ---
export interface AquaticModalityRules {
  unidadePadrao: "Metros" | "Jardas";
  estilos: ("Livre" | "Costas" | "Peito" | "Borboleta" | "Medley")[];
  permiteRevezamentos: boolean;
  permiteSomaIdades: boolean;
  permiteInscricaoParcial: boolean;
  temposAQUA: boolean;
  temposIPC: boolean;
  temposMASTER: boolean;
  regraDesqualificacao: string;
}

export interface AquaticIndexConfig {
  sistema: "AQUA 2026" | "IPC" | "MASTER";
  provaId: string;
  idadeMin: number;
  idadeMax: number;
  sexo: "All" | "Mens" | "Womens" | "Mixed";
  tempoBase: string;
  pontosBase: number;
}

export interface Modalidade {
  id: string;
  nome: string;
  codigo: string;
  formato: "Individual" | "Equipe" | "Misto";
  unidadeResultado: "Tempo" | "Pontos" | "Distância" | "Posição";
  descricao: string;
  aquatica?: AquaticModalityRules;
  situacao: "Ativa" | "Inativa";
}

export interface Categoria {
  id: string;
  nome: string;
  codigo: string;
  modalidadeId: string;
  genero: "All" | "Mens" | "Womens" | "Mixed" | "Other";
  generoAntigo?: "Masculino" | "Feminino" | "Misto" | "Aberto";
  idadeMin: number;
  idadeMax: number;
  tipoFaixa: "Global" | "Subclasses Oficiais" | "Classes Oficiais" | "Canada Age Groups" | "FFN Categories" | "USA Age Groups" | "Masters Individual" | "Masters Relay";
  escopo: "Global" | "BRA" | "CAN" | "FRA" | "USA" | "AQUA";
  nacao: string;
  nacaoNome?: string;
  listaClasses: string[];
  somaIdades: boolean;
  regras?: string;
  situacao: "Ativa" | "Inativa";
}

export interface Prova {
  id: string;
  codigo: string;
  nome: string;
  modalidadeId: string;
  unidadeDistancia: "Metros" | "Jardas";
  distancia: number;
  tipo: "Individual" | "Equipe";
  integrantes: number;
  estilo: "Livre" | "Costas" | "Peito" | "Borboleta" | "Medley";
  escopo: "Global" | "BRA" | "CAN" | "FRA" | "USA" | "AQUA";
  descricao?: string;
  situacao: "Ativa" | "Inativa";
}

export type FunctionalClassificationStatus = "Sem status" | "Nova" | "Em Revisão" | "Em Observação" | "Confirmada (CPB)" | "Confirmada (IPC)";

export interface AthleteFunctionalClass {
  classe: string;
  status: FunctionalClassificationStatus;
}

export interface AthleteEmergencyContact {
  id: string;
  nome: string;
  ddi: string;
  telefone: string;
  parentesco: string;
}

export interface AthleteAddress {
  cep: string;
  logradouro: string;
  numero: string;
  bairro: string;
  complemento: string;
  cidade: string;
  estado: string;
  pais: string;
}

export interface AthleteSportLinkDraft {
  modalidadeId: string;
  entidadeId: string;
  clubeId: string;
  categoriaId: string;
  registroFederativo: string;
}

export interface Atleta {
  id: string;
  nome: string;
  documento: string; // CPF or federation ID (used for deduplication)
  nascimento: string;
  genero: "Masculino" | "Feminino" | "Misto" | "Outro";
  email: string;
  telefone: string;
  ddiTelefone?: string;
  cidade: string;
  responsavelLegal?: string; // for minors
  modalidadePrincipalId: string;
  situacao: "Ativo" | "Inativo" | "Suspenso";
  observacoes?: string;
  criadoEm: string;
  atualizadoEm?: string;
  logoUrl?: string;
  nomeSocial?: string;
  nomeEventos?: string;
  pais?: string;
  licenca?: string;
  classificacaoFuncional?: {
    livreCostasBorboleta: AthleteFunctionalClass;
    peito: AthleteFunctionalClass;
    medley: AthleteFunctionalClass;
    tipoDeficiencia: string;
    codigosExcecao: string[];
    tagsElegibilidade: string[];
    licencaIpc: string;
  };
  filiacao?: {
    genitor1Nome: string;
    genitor1Genero: "Masculino" | "Feminino" | "";
    genitor2Nome: string;
    genitor2Genero: "Masculino" | "Feminino" | "";
  };
  endereco?: AthleteAddress;
  usarCin?: boolean;
  cin?: string;
  rg?: string;
  rgDigito?: string;
  orgaoEmissor?: string;
  ufDocumento?: string;
  tipoSanguineo?: string;
  alergias?: string;
  contatosEmergencia?: AthleteEmergencyContact[];
  vinculosEsportivos?: AthleteSportLinkDraft[];
}

export interface VinculoAtleta {
  id: string;
  atletaId: string;
  clubeId: string;
  entidadeId: string;
  modalidadeId: string;
  categoriaId?: string;
  registroFederativo?: string;
  dataInicio: string;
  dataFim?: string;
  motivoEncerramento?: string;
  situacao: "Ativo" | "Transferido" | "Encerrado";
}

export interface RelayComponent {
  atletaId: string;
  ordem: number;
  etapa: number;
  tempoEntrada?: string;
}

export interface Equipe {
  id: string;
  nome: string;
  entidadeId: string;
  clubeId: string;
  modalidadeId: string;
  categoriaId?: string;
  tecnico: string;
  atletaIds: string[];
  componentesRevezamento?: RelayComponent[];
  situacao: "Ativa" | "Inativa";
}

export type EventStatus =
  | "Rascunho"
  | "Publicado"
  | "Inscrições abertas"
  | "Inscrições encerradas"
  | "Em andamento"
  | "Resultados publicados"
  | "Encerrado"
  | "Cancelado";

export interface CompetitionStage {
  id: string;
  nome: string;
  data: string;
  aquecimentoInicio: string;
  aquecimentoFim: string;
  inicio: string;
  fim: string;
  prazoRevezamento: string;
  limiteInscricoesAtleta: number;
  limiteRevezamento: number;
  valorAtleta: number;
  valorClube: number;
}

export interface CompetitionConfig {
  pais: string;
  licenca: string;
  calculoIdade: "Ano de nascimento" | "Idade na competição";
  idadeMinima: number;
  idadeMaxima: number;
  reservasRevezamento: number;
  limiteInscricoesAtleta: number;
  limiteInscricoesRevezamento: number;
  indiceTecnico: "AQUA 2026" | "IPS" | "MASTER";
  considerarTemposDesde: string;
  considerarTemposAte: string;
  apenasTemposOficiais: boolean;
  considerarAberturasRevezamento: boolean;
  considerarParciaisRecordes: boolean;
  homologarResultados: boolean;
  publicarResultados: boolean;
  entidadesParticipantes: string[];
  nomeInstalacao: string;
  endereco: string;
  numero: string;
  bairro: string;
  complemento: string;
  cidade: string;
  estado: string;
  logoEsquerdo: string;
  logoDireito: string;
  logoRodape: string;
  permitirInscricoes: boolean;
  permitirCadastroAtletasTecnicos: boolean;
  permitirInclusaoTardia: boolean;
  autoInscricao: "Desligada" | "Atleta escolhe provas e paga" | "Atleta confirma participação";
  permitirCortes: boolean;
  prazoCancelamentos: string;
  permitirComponentesRevezamento: boolean;
  habilitarParaCBDA: boolean;
  excecaoClasseRevezamento: number;
  etapas: CompetitionStage[];
  moeda: string;
  metodosPagamento: string[];
  permitirCobrancaIndividual: boolean;
  taxaIndividualRegular: number;
  taxaIndividualAtrasada: number;
  taxaRevezamentoRegular: number;
  taxaRevezamentoAtrasada: number;
  taxaClube: number;
  piscina: "25m (SCM)" | "50m (LCM)" | "25y (SCY)";
  primeiraRaia: number;
  ultimaRaia: number;
  tipoCronometragem: "Automático" | "Semiautomático" | "Manual";
  touchpads: "2 Touchpads (Near/Far)" | "1 Touchpad (Near)";
  sistemasCronometragem: string[];
  placarEletronico: string;
  pontuarTodasEliminatorias: boolean;
  finaisEmFaixas: boolean;
  tabelaPontos: string;
  tabelasRecordes: string[];
  indicesAquaticos?: AquaticIndexConfig[];
  regrasEspecificas?: string;
  documentos: string[];
  premiarAte: number;
  premiarEliminatorias: boolean;
  arbitroGeral: string;
  escalaArbitragem: string;
}

export interface Evento {
  id: string;
  nome: string;
  entidadeId: string;
  modalidadeId: string;
  circuitoId?: string;
  tipo: "Evento" | "Campeonato" | "Etapa de circuito" | "Festival";
  data: string;
  dataFim?: string;
  local: string;
  cidade: string;
  capacidade: number;
  valorInscricao: number;
  valorEquipe?: number;
  loteAtual: string;
  permiteIndividual: boolean;
  permiteEquipe: boolean;
  regulamentoUrl?: string;
  descricao?: string;
  situacao: EventStatus;
  configuracaoCompeticao?: CompetitionConfig;
}

export type RegistrationType = "Individual" | "Equipe";
export type RegistrationStatus = "Pendente" | "Confirmada" | "Cancelada" | "Reembolsada";
export interface Inscricao {
  id: string;
  codigo: string;
  entidadeId: string;
  eventoId: string;
  tipo: RegistrationType;
  atletaId?: string;
  equipeId?: string;
  clubeId?: string;
  categoriaId?: string;
  provaId?: string;
  etapaId?: string;
  raia?: number;
  serie?: number;
  tempoEntrada?: string;
  statusBalizamento?: "Pendente" | "Confirmada" | "Cortada" | "Reclassificada";
  componentesRevezamento?: RelayComponent[];
  prova?: string;
  lote: string;
  valor: number;
  dataInscricao: string;
  situacao: RegistrationStatus;
  lancamentoId?: string;
  observacoes?: string;
}

export type ResultStatus = "Rascunho" | "Revisão" | "Publicado";
export interface Resultado {
  id: string;
  entidadeId: string;
  eventoId: string;
  inscricaoId?: string;
  modalidadeId: string;
  categoriaId?: string;
  provaId?: string;
  etapaId?: string;
  raia?: number;
  serie?: number;
  tipoParticipacao: RegistrationType;
  atletaId?: string;
  equipeId?: string;
  clubeId?: string;
  posicao: number;
  marca: string; // e.g., "00:18:42", "94.5 pts", "6.42 m"
  recorde?: boolean;
  desqualificado?: boolean;
  motivoDesqualificacao?: string;
  tempoReacao?: string;
  pontuacaoIndexada?: number;
  indiceSistema?: "AQUA 2026" | "IPC" | "MASTER";
  situacao: ResultStatus;
  observacoes?: string;
  atualizadoEm: string;
}

export interface Recorde {
  id: string;
  entidadeId: string;
  modalidadeId: string;
  categoriaId?: string;
  titulo: string;
  marca: string;
  detentor: string;
  clubeNome?: string;
  eventoNome?: string;
  dataRegistro: string;
  ambito: "Entidade" | "Estadual" | "Nacional" | "Circuito";
  situacao: "Homologado" | "Em análise";
}

export type CircuitFrameGender = "Todos" | "Masculino" | "Feminino" | "Misto";
export type CircuitTieBreaker =
  | "Mais 1ºs lugares"
  | "Mais 2ºs lugares"
  | "Mais 3ºs lugares"
  | "Mais atletas participantes"
  | "Mais etapas pontuadas"
  | "Maior pontuação numa etapa"
  | "Mais pontos na última etapa"
  | "Menor tempo na prova"
  | "Maior pontuação AQUA";

export interface CircuitFrameStageTable {
  etapaId: string;
  tabelaId: string;
  tabelaNome: string;
}

export interface CircuitFrame {
  id: string;
  nome: string;
  naipe: CircuitFrameGender;
  melhoresEtapas?: number;
  minimoEtapas?: number;
  provasIndividuais: boolean;
  revezamentos: boolean;
  tabelasPorEtapa: CircuitFrameStageTable[];
  criterioClubes: CircuitTieBreaker[];
  criterioAtletas: CircuitTieBreaker[];
}

export interface Circuito {
  id: string;
  nome: string;
  entidadeId: string;
  modalidadeId: string;
  temporada: string;
  classificacaoTipo: "Individual" | "Por clube" | "Ambas";
  tabelaPontos: string; // comma-separated, e.g. "25,18,15,12,10,8,6,4,2,1"
  descartes: number;
  criterioDesempate: string;
  observacoes?: string;
  melhoresEtapas?: number;
  minimoEtapas?: number;
  bonusTodasEtapas?: number;
  rankingAtletas?: boolean;
  quadros?: CircuitFrame[];
  situacao: "Planejado" | "Ativo" | "Encerrado";
}

export interface EtapaCircuito {
  id: string;
  circuitoId: string;
  eventoId: string;
  ordem: number;
  nome: string;
  peso: number; // multiplier, e.g. 1, 1.5, 2
  situacao: "Agendada" | "Concluída" | "Cancelada";
}

// --- Finance ---
export type FinanceNature = "Receita" | "Despesa";
export type FinanceStatus = "Pendente" | "Pago" | "Atrasado" | "Cancelado" | "Reembolsado";
export type FinanceOrigin =
  | "Manual"
  | "Inscrição"
  | "Evento"
  | "Filiação"
  | "Patrocínio"
  | "Reembolso";

export interface LancamentoFinanceiro {
  id: string;
  descricao: string;
  entidadeId: string;
  natureza: FinanceNature;
  categoria: string;
  centroCusto?: string;
  origem: FinanceOrigin;
  eventoId?: string;
  inscricaoId?: string;
  clubeId?: string;
  destinatarioEmail?: string;
  formaPagamento: "Pix" | "Cartão" | "Boleto" | "Transferência" | "Dinheiro" | "Outro";
  dataVencimento: string;
  dataPagamento?: string;
  valor: number;
  situacao: FinanceStatus;
  observacoes?: string;
}

export interface Reembolso {
  id: string;
  entidadeId: string;
  lancamentoId: string;
  inscricaoId?: string;
  eventoId?: string;
  beneficiario: string;
  valorOriginal: number;
  valorReembolso: number;
  motivo: string;
  dataSolicitacao: string;
  dataConclusao?: string;
  situacao: "Solicitado" | "Aprovado" | "Concluído" | "Recusado";
}

// --- Portal ---
export interface Noticia {
  id: string;
  titulo: string;
  entidadeId: string;
  categoria: "Geral" | "Eventos" | "Resultados" | "Comunicado" | "Institucional";
  autor: string;
  resumo: string;
  dataPublicacao: string;
  destaque: boolean;
  situacao: "Rascunho" | "Publicado" | "Arquivado";
}

export interface Banner {
  id: string;
  titulo: string;
  entidadeId: string;
  posicao: "Topo principal" | "Meio da página" | "Lateral" | "Calendário";
  linkDestino?: string;
  inicioExibicao: string;
  fimExibicao?: string;
  ordem: number;
  situacao: "Ativo" | "Agendado" | "Inativo";
}

export interface Documento {
  id: string;
  titulo: string;
  entidadeId: string;
  eventoId?: string;
  categoria: "Regulamento" | "Estatuto" | "Edital" | "Ata" | "Boletim" | "Planilha" | "Outro";
  versao: string;
  arquivoUrl?: string;
  dataPublicacao: string;
  visibilidade: "Público" | "Filiados" | "Interno";
  situacao: "Publicado" | "Rascunho" | "Revogado";
}

export interface Notificacao {
  id: string;
  titulo: string;
  entidadeId: string;
  publicoAlvo: "Todos" | "Atletas" | "Clubes" | "Dirigentes" | "Inscritos do evento";
  canal: "Painel" | "E-mail" | "WhatsApp" | "Todos";
  mensagem: string;
  dataEnvio: string;
  situacao: "Rascunho" | "Agendada" | "Enviada";
}

export interface Atendimento {
  id: string;
  protocolo: string;
  assunto: string;
  entidadeId: string;
  solicitante: string;
  email: string;
  categoria: "Inscrição" | "Pagamento" | "Filiação" | "Resultado" | "Técnico" | "Outro";
  prioridade: "Baixa" | "Média" | "Alta";
  responsavel?: string;
  mensagem: string;
  dataAbertura: string;
  situacao: "Aberto" | "Em análise" | "Aguardando retorno" | "Resolvido";
}

// --- Administration ---
export interface PerfilGestao {
  id: string;
  nome: string;
  descricao: string;
  escopo: "Plataforma" | "Entidade" | "Clube" | "Operação" | "Atleta";
  permissoes: NavGroupId[];
  podeAprovar: boolean;
  podeFinanceiro: boolean;
  situacao: "Ativo" | "Inativo";
}

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  perfilId: string;
  entidadeIds: string[]; // empty with Plataforma scope = all
  clubeId?: string;
  cargo?: string;
  telefone?: string;
  conviteData?: string;
  conviteExpiraEm?: string;
  ultimoAcesso?: string;
  podeInscreverAtletas?: boolean;
  podeLancarResultados?: boolean;
  podeAprovarInscricoes?: boolean;
  situacao: "Ativo" | "Convidado" | "Bloqueado";
}

export interface HistoricoItem {
  id: string;
  dataHora: string;
  usuario: string;
  entidadeId?: string;
  modulo: string;
  acao: "Criação" | "Edição" | "Exclusão" | "Aprovação" | "Transferência" | "Pagamento" | "Reembolso" | "Publicação";
  resumo: string;
}

export interface Database {
  entidades: Entidade[];
  dirigentes: Dirigente[];
  clubes: Clube[];
  filiacoes: FiliacaoClube[];
  vinculosModalidade: VinculoModalidade[];
  parceiros: Parceiro[];
  modalidades: Modalidade[];
  categorias: Categoria[];
  provas: Prova[];
  atletas: Atleta[];
  vinculosAtleta: VinculoAtleta[];
  equipes: Equipe[];
  eventos: Evento[];
  inscricoes: Inscricao[];
  resultados: Resultado[];
  recordes: Recorde[];
  circuitos: Circuito[];
  etapasCircuito: EtapaCircuito[];
  lancamentos: LancamentoFinanceiro[];
  reembolsos: Reembolso[];
  noticias: Noticia[];
  banners: Banner[];
  documentos: Documento[];
  notificacoes: Notificacao[];
  atendimentos: Atendimento[];
  perfis: PerfilGestao[];
  usuarios: Usuario[];
  historico: HistoricoItem[];
}
