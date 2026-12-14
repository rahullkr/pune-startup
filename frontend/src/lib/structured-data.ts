import type { CompanyDetail, CompanyLocation } from "@/features/companies/types";
import type { JobDetail } from "@/features/jobs/types";
import { SITE_URL } from "@/lib/seo";

const EMPLOYMENT_TYPE_MAP: Record<string, string> = {
  FULL_TIME: "FULL_TIME",
  PART_TIME: "PART_TIME",
  CONTRACT: "CONTRACTOR",
  INTERNSHIP: "INTERN",
  TEMPORARY: "TEMPORARY",
};

const SALARY_PERIOD_MAP: Record<string, string> = {
  YEARLY: "YEAR",
  ANNUAL: "YEAR",
  PER_ANNUM: "YEAR",
  MONTHLY: "MONTH",
  PER_MONTH: "MONTH",
  WEEKLY: "WEEK",
  DAILY: "DAY",
  HOURLY: "HOUR",
  PER_HOUR: "HOUR",
};

function postalAddress(location: CompanyLocation | null | undefined) {
  if (!location) {
    return undefined;
  }

  return {
    "@type": "PostalAddress",
    streetAddress: location.addressLine ?? undefined,
    addressLocality: location.city,
    addressRegion: location.state,
    postalCode: location.postalCode ?? undefined,
    addressCountry: location.countryCode,
  };
}

export function jobPostingJsonLd(job: JobDetail): Record<string, unknown> {
  const company = job.company;
  const location = {
    "@type": "Place",
    address: postalAddress(job.location) ?? {
      "@type": "PostalAddress",
      addressLocality: "Pune",
      addressRegion: "MH",
      addressCountry: "IN",
    },
  };

  const hasSalary = job.salaryMin !== null || job.salaryMax !== null;

  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: job.description ?? `${job.title} at ${company?.name ?? "a Pune startup"}.`,
    datePosted: job.postedAt ?? job.firstPublishedAt ?? job.createdAt,
    validThrough: job.expiresAt ?? undefined,
    employmentType: job.employmentType
      ? (EMPLOYMENT_TYPE_MAP[job.employmentType] ?? job.employmentType)
      : undefined,
    hiringOrganization: {
      "@type": "Organization",
      name: company?.name ?? "Pune startup",
      sameAs: company?.websiteUrl ?? undefined,
      logo: company?.logoUrl ?? undefined,
    },
    jobLocation: location,
    jobLocationType: job.workMode === "REMOTE" ? "TELECOMMUTE" : undefined,
    baseSalary: hasSalary
      ? {
          "@type": "MonetaryAmount",
          currency: job.salaryCurrency ?? "INR",
          value: {
            "@type": "QuantitativeValue",
            minValue: job.salaryMin ?? undefined,
            maxValue: job.salaryMax ?? undefined,
            unitText: job.salaryPeriod
              ? (SALARY_PERIOD_MAP[job.salaryPeriod] ?? undefined)
              : undefined,
          },
        }
      : undefined,
    directApply: false,
    url: `${SITE_URL}/jobs/${job.id}`,
    skills: job.skills.length > 0 ? job.skills.map((skill) => skill.skillName).join(", ") : undefined,
    identifier: {
      "@type": "PropertyValue",
      name: "Pune Startup Arena",
      value: job.id,
    },
  };
}

export function organizationJsonLd(company: CompanyDetail): Record<string, unknown> {
  const primaryLocation =
    company.locations.find((location) => location.headquarters) ?? company.locations[0];
  const hasEmployeeRange =
    company.employeeCountMin !== null || company.employeeCountMax !== null;

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: company.name,
    url: company.websiteUrl ?? `${SITE_URL}/startups/${company.id}`,
    description: company.description ?? undefined,
    logo: company.logoUrl ?? undefined,
    foundingDate: company.foundedYear ? String(company.foundedYear) : undefined,
    address: postalAddress(primaryLocation),
    numberOfEmployees: hasEmployeeRange
      ? {
          "@type": "QuantitativeValue",
          minValue: company.employeeCountMin ?? undefined,
          maxValue: company.employeeCountMax ?? undefined,
        }
      : undefined,
    sameAs: company.websiteUrl ?? undefined,
  };
}
