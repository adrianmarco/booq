export default function RootTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="booq-page-enter">{children}</div>;
}
