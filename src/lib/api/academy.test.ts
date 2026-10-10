import { reportingFixture } from "@/test/reporting-fixtures";
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  listCohorts,
  createCohort,
  openCohortApplications,
  createCourse,
  publishCourse,
  createCurriculum,
  replaceCurriculumContent,
  submitCurriculum,
  reviewCurriculum,
  getAcademyOverviewReport,
  getCourseReport,
  listEnrollmentReports,
  getEnrollmentReport,
  issueDisciplinaryAction,
  resolveDisciplinaryAction,
  listCohortCourses,
  listSubmittedCapstones,
  approveCapstoneGraduation,
  listAlumni,
  unpublishAlumni,
} from "./academy";

describe("Academy Admin API Client Functions", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("listCohorts calls GET /v1/academy/cohorts", async () => {
    const mockData = {
      data: {
        cohorts: [
          {
            id: "c-123",
            code: "cloud-systems-2026",
            name: "Cloud Systems",
            status: "accepting_applications",
          },
        ],
        total: 1,
      },
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(mockData),
      json: async () => mockData,
    });

    const res = await listCohorts();
    expect(res).toEqual(mockData);
  });

  it("createCohort calls POST /v1/academy/cohorts", async () => {
    const mockData = {
      data: {
        cohort: {
          id: "c-created",
          code: "test-cohort",
          name: "Test Cohort",
          status: "draft",
        },
      },
    };

    global.fetch = vi.fn().mockImplementation(async (url, init) => {
      expect(url).toContain("/v1/academy/cohorts");
      expect(init.method).toBe("POST");
      return {
        ok: true,
        status: 201,
        text: async () => JSON.stringify(mockData),
        json: async () => mockData,
      };
    });

    const res = await createCohort({
      code: "test-cohort",
      name: "Test Cohort",
      description: "Test description",
      capacity: 30,
      applicationsOpenAt: "2026-10-01T00:00:00Z",
      applicationsCloseAt: "2026-11-01T00:00:00Z",
      startsAt: "2026-11-15T00:00:00Z",
      endsAt: "2027-02-15T00:00:00Z",
    });

    expect(res).toEqual(mockData);
  });

  it("getAcademyOverviewReport calls GET /v1/admin/academy/reports/overview", async () => {
    const mockData = reportingFixture(20);

    global.fetch = vi.fn().mockImplementation(async (url, init) => {
      expect(url).toContain("/v1/admin/academy/reports/overview");
      expect(new URL(url).searchParams.get("cohortId")).toBe("cohort-123");
      expect(new URL(url).searchParams.get("offset")).toBe("20");
      expect(new URL(url).searchParams.get("limit")).toBe("20");
      expect(init.method).toBe("GET");
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify(mockData),
        json: async () => mockData,
      };
    });

    const res = await getAcademyOverviewReport({
      cohortId: "cohort-123",
      limit: 20,
      offset: 20,
    });
    expect(res).toEqual(mockData);
  });

  it("issueDisciplinaryAction calls POST on enrollment disciplinary-actions", async () => {
    const mockData = {
      data: {
        action: {
          id: "action-uuid",
          kind: "warning",
          reason: "Missed 3 consecutive sessions",
          status: "active",
        },
      },
    };

    global.fetch = vi.fn().mockImplementation(async (url, init) => {
      expect(url).toContain(
        "/v1/admin/academy/enrollments/enr-1/disciplinary-actions",
      );
      expect(init.method).toBe("POST");
      return {
        ok: true,
        status: 201,
        text: async () => JSON.stringify(mockData),
        json: async () => mockData,
      };
    });

    const res = await issueDisciplinaryAction("enr-1", {
      type: "warning",
      reason: "Missed 3 consecutive sessions",
    });

    expect(res).toEqual(mockData);
  });

  it("listCohortCourses calls GET /v1/admin/academy/cohorts/{cohortID}/courses", async () => {
    const mockData = {
      data: [{ id: "course-1", name: "Engineering Systems" }],
      meta: { total: 1, limit: 20, offset: 0 },
    };

    global.fetch = vi.fn().mockImplementation(async (url, init) => {
      expect(url).toContain("/v1/admin/academy/cohorts/cohort-123/courses");
      expect(init.method).toBe("GET");
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify(mockData),
        json: async () => mockData,
      };
    });

    const res = await listCohortCourses("cohort-123");
    expect(res).toEqual(mockData);
  });

  it("listSubmittedCapstones calls GET /v1/admin/academy/capstones", async () => {
    const mockData = {
      data: [{ id: "cap-1", title: "Distributed Consensus Engine" }],
      meta: { total: 1, limit: 20, offset: 0 },
    };

    global.fetch = vi.fn().mockImplementation(async (url, init) => {
      expect(url).toContain("/v1/admin/academy/capstones");
      expect(init.method).toBe("GET");
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify(mockData),
        json: async () => mockData,
      };
    });

    const res = await listSubmittedCapstones();
    expect(res).toEqual(mockData);
  });

  it("approveCapstoneGraduation calls POST /v1/admin/academy/capstones/{capstoneID}/approve", async () => {
    const mockData = {
      data: {
        capstone: { id: "cap-1", status: "approved" },
        graduation: { id: "grad-1" },
        alumni: { id: "alumni-1" },
      },
    };

    global.fetch = vi.fn().mockImplementation(async (url, init) => {
      expect(url).toContain("/v1/admin/academy/capstones/cap-1/approve");
      expect(init.method).toBe("POST");
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify(mockData),
        json: async () => mockData,
      };
    });

    const res = await approveCapstoneGraduation("cap-1", {
      expectedUpdatedAt: "2026-10-02T12:00:00Z",
      feedback: "Exceptional system design and comprehensive benchmark suite.",
    });
    expect(res).toEqual(mockData);
  });

  it("unpublishAlumni calls POST /v1/admin/academy/alumni/{profileID}/unpublish", async () => {
    const mockData = {
      data: { id: "alumni-1", isPublic: false },
    };

    global.fetch = vi.fn().mockImplementation(async (url, init) => {
      expect(url).toContain("/v1/admin/academy/alumni/alumni-1/unpublish");
      expect(init.method).toBe("POST");
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify(mockData),
        json: async () => mockData,
      };
    });

    const res = await unpublishAlumni("alumni-1", {
      expectedUpdatedAt: "2026-10-02T12:00:00Z",
      reason: "Requested private profile by graduate",
    });
    expect(res).toEqual(mockData);
  });
});
