export default function SlideChrome({
  title,
}: {
  title: string;
}) {
  return (
    <p className="beta-slide-chrome">
      <span className="beta-slide-title">{title}</span>
    </p>
  );
}
