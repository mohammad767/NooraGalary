interface ResumeVisitOverlayProps {
  onResume: () => void
}

function ResumeVisitOverlay({ onResume }: ResumeVisitOverlayProps) {
  return (
    <div className="resume-overlay">
      <div className="resume-overlay__card">
        <p className="resume-overlay__eyebrow">NOORAGALARY</p>
        <h2>Continue your visit</h2>
        <p>Click below to return to the gallery and enable first-person controls.</p>
        <button className="resume-overlay__button" onClick={onResume} type="button">
          Resume exploring
        </button>
      </div>
    </div>
  )
}

export default ResumeVisitOverlay
