export default function Panel({ titre, sousTitre, droite, className = "", children }) {
  return (
    <section className={"panel " + className}>
      <header className="panel__head">
        <div>
          <h2 className="panel__title">{titre}</h2>
          {sousTitre && <p className="panel__sub">{sousTitre}</p>}
        </div>
        {droite}
      </header>

      {children}
    </section>
  );
}