export default function CompanyHires({ hiredCount }: { hiredCount: number }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">Hired with us</span>
      <span className="font-medium">
        {hiredCount} {hiredCount === 1 ? 'candidate' : 'candidates'}
      </span>
    </div>
  );
}
