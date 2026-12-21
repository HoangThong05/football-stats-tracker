package com.hoangthong.footballtracker.dto;

import com.fasterxml.jackson.databind.JsonNode;
import io.swagger.v3.oas.annotations.media.Schema;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/**
 * Than request gui du doan, giu ti so o dang JSON THO (F-68).
 *
 * Khai bao int thi Jackson tu ep kieu TRUOC khi minh kip kiem tra: 1.5 thanh 1, null / thieu / "" thanh 0 - va du doan
 * sai duoc luu im lang. O day chi nhan dung mot SO NGUYEN JSON; moi thu khac (so le, 1.0, 1e1, chuoi, null, thieu...) la 400.
 * Khoang 0-99 van do PredictionService kiem tra nhu cu.
 */
public record PredictionSubmission(
        long matchId,
        @Schema(type = "integer", minimum = "0", maximum = "99") JsonNode homeScore,
        @Schema(type = "integer", minimum = "0", maximum = "99") JsonNode awayScore) {

    public PredictionRequest toRequest() {
        return new PredictionRequest(matchId, integer(homeScore), integer(awayScore));
    }

    private static int integer(JsonNode score) {
        if (score == null || !score.isIntegralNumber() || !score.canConvertToInt()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ti so khong hop le");
        }
        return score.intValue();
    }
}
