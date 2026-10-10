"use client";
import { QueryState } from "@/components/ui/query-state";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  getAdminProfile,
  updateAdminProfile,
  type AdminContentProfile,
} from "@/lib/api/content";
import { isKybernApiError } from "@/lib/errors";
import {
  User,
  Plus,
  ArrowRight,
  Check,
  AlertCircle,
  HelpCircle,
  X,
  FileText,
  Mail,
  MapPin,
  Phone,
  Globe,
  Loader2,
} from "lucide-react";

export default function PublicProfilePage() {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = React.useState(false);

  // Form State
  const [bio, setBio] = React.useState("");
  const [avatarUrl, setAvatarUrl] = React.useState("");
  const [publicEmail, setPublicEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [whatsappNumber, setWhatsappNumber] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [githubUrl, setGithubUrl] = React.useState("");
  const [linkedInUrl, setLinkedInUrl] = React.useState("");
  const [twitterUrl, setTwitterUrl] = React.useState("");
  const [skillsInput, setSkillsInput] = React.useState("");

  const [experiences, setExperiences] = React.useState<
    {
      role: string;
      company: string;
      startedOn: string;
      endedOn: string | null;
      isCurrent: boolean;
      workType: string;
      locationType: string;
      location: string;
      description: string;
    }[]
  >([]);

  const [education, setEducation] = React.useState<
    {
      degree: string;
      institution: string;
      startedOn: string;
      endedOn: string | null;
      programType: string;
    }[]
  >([]);

  const [certifications, setCertifications] = React.useState<
    {
      name: string;
      issuedYear: number;
    }[]
  >([]);

  // Background entry modal
  const [entryModal, setEntryModal] = React.useState<{
    category: "experiences" | "education" | "certifications";
    title: string;
  } | null>(null);

  const [expRole, setExpRole] = React.useState("");
  const [expCompany, setExpCompany] = React.useState("");
  const [expStartedOn, setExpStartedOn] = React.useState("2024-01-01");
  const [expEndedOn, setExpEndedOn] = React.useState("");
  const [expIsCurrent, setExpIsCurrent] = React.useState(true);
  const [expDesc, setExpDesc] = React.useState("");

  const [eduDegree, setEduDegree] = React.useState("");
  const [eduInstitution, setEduInstitution] = React.useState("");
  const [eduStartedOn, setEduStartedOn] = React.useState("2020-09-01");
  const [eduEndedOn, setEduEndedOn] = React.useState("2024-06-30");

  const [certName, setCertName] = React.useState("");
  const [certYear, setCertYear] = React.useState(new Date().getFullYear());

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Queries
  const {
    data: profileData,
    isLoading,
    error: fetchError,
    refetch,
  } = useQuery({
    queryKey: ["content", "profile"],
    queryFn: async () => {
      try {
        const res = await getAdminProfile();
        return res.data;
      } catch (err) {
        if (isKybernApiError(err) && err.status === 404) {
          return null;
        }
        throw err;
      }
    },
    enabled: isAuthenticated,
  });

  const profile = profileData || null;

  // Reset the editable draft only when a different server snapshot arrives.
  const [loadedProfile, setLoadedProfile] =
    React.useState<AdminContentProfile | null>(null);
  if (profile && profile !== loadedProfile) {
    setLoadedProfile(profile);
    setBio(profile.bio || "");
    setAvatarUrl(profile.avatarUrl || "");
    setPublicEmail(profile.publicEmail || "");
    setPhone(profile.phone || "");
    setWhatsappNumber(profile.whatsappNumber || "");
    setLocation(profile.location || "");
    setGithubUrl(profile.githubUrl || "");
    setLinkedInUrl(profile.linkedInUrl || "");
    setTwitterUrl(profile.twitterUrl || "");
    setSkillsInput((profile.skills || []).join(", "));
    setExperiences(profile.experiences || []);
    setEducation(profile.education || []);
    setCertifications(profile.certifications || []);
  }

  // Mutation
  const updateMutation = useMutation({
    mutationFn: async () => {
      const skills = skillsInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const expectedVersion = profile?.version ?? 0;

      return await updateAdminProfile({
        expectedVersion,
        bio: bio.trim(),
        avatarUrl: avatarUrl.trim(),
        publicEmail: publicEmail.trim(),
        phone: phone.trim(),
        whatsappNumber: whatsappNumber.trim(),
        location: location.trim(),
        githubUrl: githubUrl.trim(),
        linkedInUrl: linkedInUrl.trim(),
        twitterUrl: twitterUrl.trim(),
        skills,
        experiences,
        education,
        certifications,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["content", "profile"] });
      showToast("Public profile updated successfully.");
      setErrorMessage(null);
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        setErrorMessage(err.message || "Failed to update profile.");
      } else {
        setErrorMessage("An unexpected error occurred.");
      }
    },
  });

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    updateMutation.mutate();
  };

  const handleAddExperience = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expRole.trim() || !expCompany.trim()) return;

    setExperiences((prev) => [
      ...prev,
      {
        role: expRole.trim(),
        company: expCompany.trim(),
        startedOn: expStartedOn,
        endedOn: expIsCurrent ? null : expEndedOn || null,
        isCurrent: expIsCurrent,
        workType: "Full-time",
        locationType: "Remote",
        location: location || "Nigeria",
        description: expDesc.trim(),
      },
    ]);

    setEntryModal(null);
    setExpRole("");
    setExpCompany("");
    setExpDesc("");
  };

  const handleAddEducation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eduDegree.trim() || !eduInstitution.trim()) return;

    setEducation((prev) => [
      ...prev,
      {
        degree: eduDegree.trim(),
        institution: eduInstitution.trim(),
        startedOn: eduStartedOn,
        endedOn: eduEndedOn || null,
        programType: "Degree",
      },
    ]);

    setEntryModal(null);
    setEduDegree("");
    setEduInstitution("");
  };

  const handleAddCertification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!certName.trim()) return;

    setCertifications((prev) => [
      ...prev,
      {
        name: certName.trim(),
        issuedYear: Number(certYear) || new Date().getFullYear(),
      },
    ]);

    setEntryModal(null);
    setCertName("");
  };

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
        <span className="mono text-xs text-muted">
          Loading public profile manifest...
        </span>
      </div>
    );
  }

  if (fetchError)
    return (
      <QueryState
        loading={false}
        error={fetchError}
        retry={() => void refetch()}
      />
    );

  return (
    <div className="stack">
      {toastMessage && (
        <div className="toast" role="status">
          {toastMessage}
        </div>
      )}

      {/* Page Header */}
      <div className="between wrap pagehead">
        <div>
          <span className="eyebrow">CONTENT MANAGEMENT &middot; PROFILE</span>
          <h1>Public platform biography & credentials.</h1>
          <p>
            Maintain the verified profile narrative displayed across consulting
            and academy surfaces.
          </p>
        </div>
        <div className="row wrap gap-3">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="btn"
          >
            <span>Preview card</span>
          </button>
          <button
            type="button"
            onClick={handleSaveProfile}
            disabled={updateMutation.isPending}
            className="btn primary"
          >
            {updateMutation.isPending ? "Saving changes..." : "Save profile"}
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="banner error text-xs flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSaveProfile} className="stack">
        {/* 2-Column: Bio & Contact */}
        <div className="columns" style={{ gridTemplateColumns: "1.4fr 1fr" }}>
          {/* Narrative & Bio */}
          <div className="card pad space-y-4">
            <div className="between">
              <h2>Executive narrative</h2>
              <span className="mono text-xs text-muted">
                v{profile?.version ?? 0}
              </span>
            </div>
            <p className="small muted">
              Core positioning paragraph describing engineering philosophy,
              delivery focus, and mission.
            </p>

            <div>
              <label className="small muted block mb-1">Public biography</label>
              <textarea
                className="w-full p-3 rounded-control border border-border-default bg-surface-field text-sm leading-relaxed"
                rows={5}
                placeholder="We build practical cloud and platform engineering capabilities through consulting, teaching, and hands-on technical work..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>

            <div>
              <label className="small muted block mb-1">
                Primary core skills (comma-separated)
              </label>
              <input
                type="text"
                className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                placeholder="Platform engineering, Cloud infrastructure, Kubernetes, Site reliability"
                value={skillsInput}
                onChange={(e) => setSkillsInput(e.target.value)}
              />
            </div>
          </div>

          {/* Contact Details & Links */}
          <div className="card pad space-y-3">
            <h2>Public contact & links</h2>
            <p className="small muted">
              Official coordinates for prospective clients and partners.
            </p>

            <div>
              <label className="small muted block mb-1">
                Public inquiry email
              </label>
              <input
                type="email"
                className="w-full p-2 rounded-control border border-border-default bg-surface-field text-sm"
                placeholder="hello@kybern.org"
                value={publicEmail}
                onChange={(e) => setPublicEmail(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="small muted block mb-1">Phone</label>
                <input
                  type="text"
                  className="w-full p-2 rounded-control border border-border-default bg-surface-field text-sm"
                  placeholder="+234..."
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div>
                <label className="small muted block mb-1">WhatsApp</label>
                <input
                  type="text"
                  className="w-full p-2 rounded-control border border-border-default bg-surface-field text-sm"
                  placeholder="+234..."
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="small muted block mb-1">Primary location</label>
              <input
                type="text"
                className="w-full p-2 rounded-control border border-border-default bg-surface-field text-sm"
                placeholder="Lagos, Nigeria"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>

            <div>
              <label className="small muted block mb-1">
                GitHub organization
              </label>
              <input
                type="url"
                className="w-full p-2 rounded-control border border-border-default bg-surface-field text-sm"
                placeholder="https://github.com/kybern-v2"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
              />
            </div>

            <div>
              <label className="small muted block mb-1">LinkedIn URL</label>
              <input
                type="url"
                className="w-full p-2 rounded-control border border-border-default bg-surface-field text-sm"
                placeholder="https://linkedin.com/company/kybern"
                value={linkedInUrl}
                onChange={(e) => setLinkedInUrl(e.target.value)}
              />
            </div>

            <div>
              <label className="small muted block mb-1">
                X / Twitter handle
              </label>
              <input
                type="url"
                className="w-full p-2 rounded-control border border-border-default bg-surface-field text-sm"
                placeholder="https://x.com/kybern_io"
                value={twitterUrl}
                onChange={(e) => setTwitterUrl(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* 3-Column Background: Experience, Education, Certifications */}
        <div className="columns" style={{ gridTemplateColumns: "1fr 1fr 1fr" }}>
          {/* Experience */}
          <div className="card pad space-y-3">
            <div className="between">
              <h2>Key experience</h2>
              <button
                type="button"
                onClick={() =>
                  setEntryModal({
                    category: "experiences",
                    title: "Add experience",
                  })
                }
                className="iconbtn text-primary"
                title="Add experience record"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 mt-2">
              {experiences.length === 0 ? (
                <div className="py-6 text-center text-muted small">
                  No experience records added.
                </div>
              ) : (
                experiences.map((exp, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-control border border-border-default bg-surface-subtle space-y-0.5"
                  >
                    <div className="between">
                      <b className="text-xs">{exp.role}</b>
                      <button
                        type="button"
                        onClick={() =>
                          setExperiences((prev) =>
                            prev.filter((_, i) => i !== idx),
                          )
                        }
                        className="text-muted hover:text-red p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                    <p className="text-xs text-muted">{exp.company}</p>
                    <span className="small muted block text-[10px]">
                      {exp.startedOn} &ndash;{" "}
                      {exp.isCurrent ? "Present" : exp.endedOn || "—"}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Education */}
          <div className="card pad space-y-3">
            <div className="between">
              <h2>Education</h2>
              <button
                type="button"
                onClick={() =>
                  setEntryModal({
                    category: "education",
                    title: "Add education",
                  })
                }
                className="iconbtn text-primary"
                title="Add education record"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 mt-2">
              {education.length === 0 ? (
                <div className="py-6 text-center text-muted small">
                  No education records added.
                </div>
              ) : (
                education.map((edu, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-control border border-border-default bg-surface-subtle space-y-0.5"
                  >
                    <div className="between">
                      <b className="text-xs">{edu.degree}</b>
                      <button
                        type="button"
                        onClick={() =>
                          setEducation((prev) =>
                            prev.filter((_, i) => i !== idx),
                          )
                        }
                        className="text-muted hover:text-red p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                    <p className="text-xs text-muted">{edu.institution}</p>
                    <span className="small muted block text-[10px]">
                      {edu.startedOn} &ndash; {edu.endedOn || "Present"}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Certifications */}
          <div className="card pad space-y-3">
            <div className="between">
              <h2>Certifications</h2>
              <button
                type="button"
                onClick={() =>
                  setEntryModal({
                    category: "certifications",
                    title: "Add certification",
                  })
                }
                className="iconbtn text-primary"
                title="Add certification record"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 mt-2">
              {certifications.length === 0 ? (
                <div className="py-6 text-center text-muted small">
                  No certifications recorded.
                </div>
              ) : (
                certifications.map((cert, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-control border border-border-default bg-surface-subtle space-y-0.5"
                  >
                    <div className="between">
                      <b className="text-xs">{cert.name}</b>
                      <button
                        type="button"
                        onClick={() =>
                          setCertifications((prev) =>
                            prev.filter((_, i) => i !== idx),
                          )
                        }
                        className="text-muted hover:text-red p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="small muted block text-[10px]">
                      Issued {cert.issuedYear}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </form>

      {/* Modal: Add Background Entry */}
      {entryModal && (
        <div className="modal-backdrop">
          <div className="card modal-card p-6 max-w-md w-full space-y-4">
            <div className="between">
              <h2>{entryModal.title}</h2>
              <button
                type="button"
                onClick={() => setEntryModal(null)}
                className="iconbtn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {entryModal.category === "experiences" && (
              <form
                onSubmit={handleAddExperience}
                className="space-y-3 text-sm"
              >
                <div>
                  <label className="small muted block mb-1">
                    Role / Title *
                  </label>
                  <input
                    type="text"
                    className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                    placeholder="e.g. Lead Platform Architect"
                    value={expRole}
                    onChange={(e) => setExpRole(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="small muted block mb-1">
                    Company / Organization *
                  </label>
                  <input
                    type="text"
                    className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                    placeholder="e.g. Kybern"
                    value={expCompany}
                    onChange={(e) => setExpCompany(e.target.value)}
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="small muted block mb-1">Start Date</label>
                    <input
                      type="date"
                      className="w-full p-2 rounded-control border border-border-default bg-surface-field text-sm"
                      value={expStartedOn}
                      onChange={(e) => setExpStartedOn(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="small muted block mb-1">End Date</label>
                    <input
                      type="date"
                      disabled={expIsCurrent}
                      className="w-full p-2 rounded-control border border-border-default bg-surface-field text-sm"
                      value={expEndedOn}
                      onChange={(e) => setExpEndedOn(e.target.value)}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="current-role"
                    checked={expIsCurrent}
                    onChange={(e) => setExpIsCurrent(e.target.checked)}
                  />
                  <label htmlFor="current-role" className="small">
                    Current ongoing role
                  </label>
                </div>
                <div>
                  <label className="small muted block mb-1">Description</label>
                  <textarea
                    rows={2}
                    className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                    placeholder="Architectural scope and responsibilities..."
                    value={expDesc}
                    onChange={(e) => setExpDesc(e.target.value)}
                  />
                </div>
                <div className="between pt-2">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setEntryModal(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn primary">
                    Add experience
                  </button>
                </div>
              </form>
            )}

            {entryModal.category === "education" && (
              <form onSubmit={handleAddEducation} className="space-y-3 text-sm">
                <div>
                  <label className="small muted block mb-1">
                    Degree / Qualification *
                  </label>
                  <input
                    type="text"
                    className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                    placeholder="e.g. B.Sc. Computer Engineering"
                    value={eduDegree}
                    onChange={(e) => setEduDegree(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="small muted block mb-1">
                    Institution *
                  </label>
                  <input
                    type="text"
                    className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                    placeholder="e.g. University of Lagos"
                    value={eduInstitution}
                    onChange={(e) => setEduInstitution(e.target.value)}
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="small muted block mb-1">Started</label>
                    <input
                      type="date"
                      className="w-full p-2 rounded-control border border-border-default bg-surface-field text-sm"
                      value={eduStartedOn}
                      onChange={(e) => setEduStartedOn(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="small muted block mb-1">Completed</label>
                    <input
                      type="date"
                      className="w-full p-2 rounded-control border border-border-default bg-surface-field text-sm"
                      value={eduEndedOn}
                      onChange={(e) => setEduEndedOn(e.target.value)}
                    />
                  </div>
                </div>
                <div className="between pt-2">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setEntryModal(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn primary">
                    Add education
                  </button>
                </div>
              </form>
            )}

            {entryModal.category === "certifications" && (
              <form
                onSubmit={handleAddCertification}
                className="space-y-3 text-sm"
              >
                <div>
                  <label className="small muted block mb-1">
                    Certification name *
                  </label>
                  <input
                    type="text"
                    className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                    placeholder="e.g. Certified Kubernetes Administrator (CKA)"
                    value={certName}
                    onChange={(e) => setCertName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="small muted block mb-1">
                    Year issued *
                  </label>
                  <input
                    type="number"
                    className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                    value={certYear}
                    onChange={(e) => setCertYear(Number(e.target.value))}
                    required
                  />
                </div>
                <div className="between pt-2">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setEntryModal(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn primary">
                    Add certification
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewOpen && (
        <div className="modal-backdrop">
          <div className="card modal-card p-6 max-w-xl w-full space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="between">
              <span className="eyebrow">PUBLIC BIO PREVIEW</span>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="iconbtn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm leading-relaxed whitespace-pre-line">
              {bio || "No biography narrative specified."}
            </p>

            <div className="flex flex-wrap gap-1.5 pt-2">
              {skillsInput
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
                .map((s, idx) => (
                  <span key={idx} className="pill blue text-xs">
                    {s}
                  </span>
                ))}
            </div>

            <div className="p-4 rounded-card bg-surface-subtle border border-border-default text-xs space-y-1 text-muted">
              <div>
                Email: <b className="text-text-primary">{publicEmail || "—"}</b>
              </div>
              <div>
                Location: <b className="text-text-primary">{location || "—"}</b>
              </div>
              <div>
                GitHub: <b className="text-text-primary">{githubUrl || "—"}</b>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                className="btn primary"
                onClick={() => setPreviewOpen(false)}
              >
                Close preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
