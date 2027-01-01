package com.hoangthong.footballtracker.client.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.List;

/** GET /v4/competitions/{code}/teams: moi doi cua giai, moi phan tu day du nhu /teams/{id} (co HLV va doi hinh). */
@JsonIgnoreProperties(ignoreUnknown = true)
public record TeamsApiResponse(List<TeamApiResponse> teams) {
}
