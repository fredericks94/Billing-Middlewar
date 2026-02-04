import type { JobtreadJob } from "@shared/client-schema";
import EstimatingWorkspace from "@/components/estimating-workspace";

interface JobEstimatingTabProps {
  jobId: string;
  job: JobtreadJob;
}

export default function JobEstimatingTab({ jobId, job }: JobEstimatingTabProps) {
  return <EstimatingWorkspace jobId={jobId} job={job} />;
}
