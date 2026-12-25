package com.hoangthong.footballtracker.repository;

import com.hoangthong.footballtracker.entity.LegalConfirmation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface LegalConfirmationRepository extends JpaRepository<LegalConfirmation, Long> {

    interface KindVersion {
        LegalConfirmation.Kind getKind();

        String getVersion();
    }

    @Query("SELECT c.kind AS kind, c.version AS version FROM LegalConfirmation c WHERE c.user.email = :email")
    List<KindVersion> findByEmail(@Param("email") String email);

    /** Lap lai hay hai request cung luc: giu dong dau tien, moc gio cu khong bi doi. */
    @Modifying
    @Query(nativeQuery = true, value = """
            INSERT INTO legal_confirmation (user_id, kind, version, confirmed_at, source)
            VALUES (:userId, :kind, :version, :now, :source)
            ON CONFLICT (user_id, kind, version) DO NOTHING
            """)
    int insertIfAbsent(@Param("userId") long userId, @Param("kind") String kind, @Param("version") String version,
                       @Param("now") Instant now, @Param("source") String source);
}
