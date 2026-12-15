import { describe, expect, it } from "vitest"
import { isValidPushEndpoint } from "./push"

describe("isValidPushEndpoint", () => {
  it("accepts HTTPS push service URLs", () => {
    expect(isValidPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true)
    expect(isValidPushEndpoint("https://web.push.apple.com/Q1234")).toBe(true)
  })

  it("accepts http://localhost for local testing", () => {
    expect(isValidPushEndpoint("http://localhost:8080/push")).toBe(true)
  })

  it("rejects insecure HTTP or malformed URLs", () => {
    expect(isValidPushEndpoint("http://example.com/push")).toBe(false)
    expect(isValidPushEndpoint("javascript:alert(1)")).toBe(false)
    expect(isValidPushEndpoint("not-a-url")).toBe(false)
  })
})
