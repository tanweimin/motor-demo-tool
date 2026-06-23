export async function getMotors(): Promise<string[]> {
  const res = await fetch('/api/motors');
  const json = await res.json();
  return json.data as string[];
}

export async function connectDevice(
  ip: string,
): Promise<{ output: string; connected: boolean }> {
  const res = await fetch('/api/adb/connect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ip }),
  });
  const json = await res.json();
  if (json.code !== 0) throw new Error(json.message);
  return json.data;
}

export async function executeCommand(
  ip: string,
  command: string,
): Promise<{ output: string; exit_code: number }> {
  const res = await fetch('/api/adb/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ip, command }),
  });
  const json = await res.json();
  if (json.code !== 0) throw new Error(json.message);
  return json.data;
}
