// // import { JOURNAL } from "../data/journalData";

// // function initiales(e) {
// //   if (!e.prenom || !e.nom) return "?";
// //   return (e.prenom[0] + e.nom[0]).toUpperCase();
// // }

// // function nomAffiche(e) {
// //   if (!e.prenom || !e.nom) return `Badge ${e.badge}`;
// //   return `${e.prenom} ${e.nom}`;
// // }



// // export default function JournalLive() {
// //   console.log(JOURNAL);
// //   return <p>Journal toz</p>;
// // }


// import { Search, ChevronDown, ArrowRightToLine, ArrowLeftToLine } from "lucide-react";
// import { JOURNAL } from "../data/journalData";
// import "../styles/journalLive.css"
// function initiales(e) {
//   if (!e.prenom || !e.nom) return "?";
//   return (e.prenom[0] + e.nom[0]).toUpperCase();
// }

// function nomAffiche(e) {
//   if (!e.prenom || !e.nom) return `Badge ${e.badge}`;
//   return `${e.prenom} ${e.nom}`;
// }

// const DIRECTIONS = {
//   entree: { label: "Entrée", Icon: ArrowRightToLine },
//   sortie: { label: "Sortie", Icon: ArrowLeftToLine },
// };

// const RESULTATS = {
//   autorise: "Autorisé",
//   refuse: "Refusé",
// };

// export default function JournalLive() {
//   return (
//     <section className="journal">
//       <div className="journal__toolbar">
//         <div className="journal__search">
//           <Search size={16} />
//           <input type="text" placeholder="Rechercher un nom..." />
//         </div>

//         <div className="journal__select">
//           <select>
//             <option>Toutes</option>
//           </select>
//           <ChevronDown size={14} />
//         </div>

//         <div className="journal__select">
//           <select>
//             <option>Tous</option>
//           </select>
//           <ChevronDown size={14} />
//         </div>

//         <div className="journal__select">
//           <select>
//             <option>Aujourd'hui</option>
//           </select>
//           <ChevronDown size={14} />
//         </div>

//         <div className="journal__live">
//           <span className="journal__live-dot" />
//           Direct
//         </div>
//       </div>

//       <table className="journal__table">
//         <thead>
//           <tr>
//             <th>Heure</th>
//             <th>Salle</th>
//             <th>Nom</th>
//             <th>Rôle</th>
//             <th>Direction</th>
//             <th>Résultat</th>
//           </tr>
//         </thead>
//         <tbody>
//           {JOURNAL.map((e) => {
//             const { label, Icon } = DIRECTIONS[e.direction];
//             return (
//               <tr key={e.id}>
//                 <td className="journal__time">{e.heure}</td>
//                 <td><span className="journal__room">{e.salle}</span></td>
//                 <td>
//                   <div className="journal__person">
//                     <span className={"journal__avatar journal__avatar--" + e.couleur}>
//                       {initiales(e)}
//                     </span>
//                     <span className="journal__name">{nomAffiche(e)}</span>
//                   </div>
//                 </td>
//                 <td>{e.role}</td>
//                 <td>
//                   <span className={"journal__dir journal__dir--" + e.direction}>
//                     <Icon size={14} /> {label}
//                   </span>
//                 </td>
//                 <td>
//                   <span className={"journal__result journal__result--" + e.resultat}>
//                     {RESULTATS[e.resultat]}
//                   </span>
//                   {e.raison && <div className="journal__reason">{e.raison}</div>}
//                 </td>
//               </tr>
//             );
//           })}
//         </tbody>
//       </table>
//     </section>
//   );
// }



import { ArrowRightToLine, ArrowLeftToLine } from "lucide-react";
import { JOURNAL } from "../data/journalData";
import "../styles/journalLive.css";

function initiales(e) {
  if (!e.prenom || !e.nom) return "?";
  return (e.prenom[0] + e.nom[0]).toUpperCase();
}

function nomAffiche(e) {
  if (!e.prenom || !e.nom) return `Badge ${e.badge}`;
  return `${e.prenom} ${e.nom}`;
}

const DIRECTIONS = {
  entree: { label: "Entrée", Icon: ArrowRightToLine },
  sortie: { label: "Sortie", Icon: ArrowLeftToLine },
};

const RESULTATS = {
  autorise: "Autorisé",
  refuse: "Refusé",
};

export default function JournalLive() {
  return (
    <section className="journal">
      <table className="journal__table">
        <thead>
          <tr>
            <th>Heure</th>
            <th>Salle</th>
            <th>Nom</th>
            <th>Rôle</th>
            <th>Direction</th>
            <th>Résultat</th>
          </tr>
        </thead>
        <tbody>
          {JOURNAL.map((e) => {
            const { label, Icon } = DIRECTIONS[e.direction];
            return (
              <tr key={e.id}>
                <td className="journal__time">{e.heure}</td>
                <td><span className="journal__room">{e.salle}</span></td>
                <td>
                  <div className="journal__person">
                    <span className={"journal__avatar journal__avatar--" + e.couleur}>
                      {initiales(e)}
                    </span>
                    <span className="journal__name">{nomAffiche(e)}</span>
                  </div>
                </td>
                <td>{e.role}</td>
                <td>
                  <span className={"journal__dir journal__dir--" + e.direction}>
                    <Icon size={14} /> {label}
                  </span>
                </td>
                <td>
                  <span className={"journal__result journal__result--" + e.resultat}>
                    {RESULTATS[e.resultat]}
                  </span>
                  {e.raison && <div className="journal__reason">{e.raison}</div>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}