import ConsultationList from "../../components/ConsultationList";

export default function Consultations() {
  return <section aria-labelledby="my-consultations-title">
    <div className="publisher-panel-heading">
      <div>
        <h1 id="my-consultations-title">Mis consultas</h1>
        <p>Solicitudes de información que enviaste a otros publicadores</p>
      </div>
    </div>

    <ConsultationList />
  </section>;
}
