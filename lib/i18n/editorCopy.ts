/**
 * Textos dos editores de Páginas e Scripts (barra, menu e diálogos), nos dois idiomas. Chegam aos
 * componentes por `PanelDictionary["common"]["editor"]`; os textos próprios de cada módulo (avisos de
 * publicação, gatilhos) continuam no dicionário dele.
 */
export type EditorCopy = {
  unsaved: string;
  save: string;
  publish: string;
  /** Nome no lugar do título enquanto a página nova não tem um. */
  newPage: string;
  /** Diálogo de dados: dica do nome na barra e título, por módulo. */
  pageDataHint: string;
  pageData: string;
  scriptDataHint: string;
  scriptData: string;
  done: string;
  google: string;
  googleTitle: string;
  googleDescription: string;
  googleKeyword: string;
  images: string;
  /** Item do menu, com `{count}`. */
  imagesCount: string;
  imagesEmpty: string;
  swapImage: string;
  versions: string;
  openLive: string;
  duplicate: string;
  /** Diálogo do script: um assunto por aba. */
  tabs: { label: string; pages: string; place: string; when: string };
  scriptName: string;
  pickAll: string;
  pickNone: string;
  zones: Record<
    "HEADER" | "BODY_START" | "BODY_END",
    { title: string; hint: string }
  >;
  order: string;
  orderHint: string;
  testingOn: string;
  /** Testar sem nenhuma página cadastrada. */
  testingEmpty: string;
  /** Script com gatilho: a prévia o mostra na hora. */
  testingTrigger: string;
  testOnPage: string;
};

export const editorCopyEn: EditorCopy = {
  unsaved: "Unsaved",
  save: "Save",
  publish: "Publish",
  newPage: "New page",
  pageDataHint: "Change name, address and folder",
  pageData: "Page details",
  scriptDataHint: "Change name, pages and position",
  scriptData: "Where and when it runs",
  done: "Done",
  google: "How it looks on Google",
  googleTitle: "Title",
  googleDescription: "Description",
  googleKeyword: "Keyword",
  images: "Images",
  imagesCount: "Images ({count})",
  imagesEmpty: "There are no images in the code.",
  swapImage: "Swap {name}",
  versions: "Versions",
  openLive: "Open on the site",
  duplicate: "Duplicate",
  tabs: { label: "Topic", pages: "Pages", place: "Place", when: "When" },
  scriptName: "Script name",
  pickAll: "All",
  pickNone: "Clear",
  zones: {
    HEADER: { title: "Invisible", hint: "Pixel, analytics and ad codes" },
    BODY_START: {
      title: "At the top",
      hint: "Bar or notice above the content",
    },
    BODY_END: {
      title: "On top or at the end",
      hint: "Pop-up, chat and floating button",
    },
  },
  order: "Order between scripts",
  orderHint: "The lowest number runs first",
  testingOn: "Testing on",
  testingEmpty: "Create a page to test this script on it.",
  testingTrigger: "Shown right away here, without waiting for the trigger.",
  testOnPage: "Test on a page",
};

export const editorCopyPtBr: EditorCopy = {
  unsaved: "Não salvo",
  save: "Salvar",
  publish: "Publicar",
  newPage: "Nova página",
  pageDataHint: "Mudar nome, endereço e pasta",
  pageData: "Dados da página",
  scriptDataHint: "Mudar nome, páginas e posição",
  scriptData: "Onde e quando roda",
  done: "Pronto",
  google: "Como aparece no Google",
  googleTitle: "Título",
  googleDescription: "Descrição",
  googleKeyword: "Palavra-chave",
  images: "Imagens",
  imagesCount: "Imagens ({count})",
  imagesEmpty: "Não há imagens no código.",
  swapImage: "Trocar {name}",
  versions: "Versões",
  openLive: "Abrir no site",
  duplicate: "Duplicar",
  tabs: { label: "Assunto", pages: "Páginas", place: "Lugar", when: "Quando" },
  scriptName: "Nome do script",
  pickAll: "Todas",
  pickNone: "Desmarcar",
  zones: {
    HEADER: { title: "Invisível", hint: "Pixel, análise e códigos de anúncio" },
    BODY_START: { title: "No topo", hint: "Faixa ou aviso acima do conteúdo" },
    BODY_END: {
      title: "Por cima ou no fim",
      hint: "Pop-up, chat e botão flutuante",
    },
  },
  order: "Ordem entre scripts",
  orderHint: "O menor número roda primeiro",
  testingOn: "Testando em",
  testingEmpty: "Crie uma página para testar o script nela.",
  testingTrigger: "Aqui ele aparece na hora, sem esperar o gatilho.",
  testOnPage: "Testar numa página",
};
