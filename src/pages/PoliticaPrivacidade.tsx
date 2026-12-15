import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";

const SECTIONS: { title: string; body: string }[] = [
  {
    title: "1. Coleta de dados",
    body:
      "Coletamos apenas os dados necessários para o funcionamento da plataforma: nome, e-mail, número de WhatsApp, congregação e disponibilidade de voluntários. Esses dados são fornecidos voluntariamente pelo usuário.",
  },
  {
    title: "2. Uso dos dados",
    body:
      "Os dados são utilizados exclusivamente para organização de escalas, comunicação entre coordenadores e voluntários, e gestão de departamentos dentro da plataforma.",
  },
  {
    title: "3. Compartilhamento",
    body:
      "Seus dados não são compartilhados com terceiros. Apenas coordenadores do departamento ao qual você está vinculado têm acesso aos seus dados de contato.",
  },
  {
    title: "4. Segurança",
    body:
      "Utilizamos criptografia, autenticação segura e permissões de acesso por usuário para proteger suas informações.",
  },
  {
    title: "5. Seus direitos (LGPD)",
    body:
      "Você pode solicitar a consulta, correção ou exclusão dos seus dados pessoais a qualquer momento pelo seu perfil ou junto à coordenação do evento.",
  },
];

/**
 * Política de Privacidade em página dedicada (rota pública), no lugar do
 * antigo modal. Acessível pelo login e pelas Configurações.
 */
export default function PoliticaPrivacidade() {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Política de Privacidade — EscalaFácil";
  }, []);

  function goBack() {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/");
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col">
      {/* Contextual Top Navigation */}
      <header
        className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[var(--ef-border)] px-4 py-3 backdrop-blur-sm"
        style={{ background: "color-mix(in srgb, var(--ef-bg) 95%, transparent)" }}
      >
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-2 rounded-full border border-[var(--ef-border)] bg-[var(--ef-tile-high)] px-3 py-2 text-sm font-semibold text-[var(--ef-text)] transition-colors duration-state-change hover:bg-[var(--ef-tile-highest)]"
        >
          <i className="fi fi-rr-arrow-left" aria-hidden="true" />
          Voltar
        </button>
        <Link
          to="/"
          className="inline-flex items-center rounded-full px-3 py-2 text-sm font-semibold text-[var(--ef-text)] transition-colors duration-state-change hover:text-[var(--ef-accent-strong)]"
        >
          Ir para o início
        </Link>
      </header>

      {/* Main Content */}
      <main className="flex flex-col gap-6 px-4 py-6 pb-12">
        {/* Page Heading */}
        <section className="flex flex-col gap-2">
          <span className="ef-eyebrow">Privacidade</span>
          <h1 className="font-display text-headline-lg text-balance text-[var(--ef-text)]">
            Política de Privacidade e LGPD
          </h1>
          <p className="text-sm leading-5 text-[var(--ef-muted)]">
            Entenda como o EscalaFácil coleta, usa e protege as informações de voluntários e
            coordenadores.
          </p>
        </section>

        {/* Policy Sections Card */}
        <section
          className="ef-card flex flex-col gap-6 p-6"
          aria-label="Conteúdo da política de privacidade"
        >
          {SECTIONS.map((section) => (
            <div key={section.title} className="flex flex-col gap-2">
              <h2 className="text-title-md text-[var(--ef-text)]">{section.title}</h2>
              <p className="text-sm leading-5 text-[var(--ef-text-2)]">{section.body}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
