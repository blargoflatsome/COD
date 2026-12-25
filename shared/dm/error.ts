/** Something the DM did that a tool turns down. The page shows the message. */
export class DmError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}
