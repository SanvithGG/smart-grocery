package com.example.backend.repository;

import com.example.backend.entity.PriceCache;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface PriceCacheRepository extends JpaRepository<PriceCache, Long> {

    List<PriceCache> findByProductQueryIgnoreCaseAndFetchedAtAfter(String productQuery, LocalDateTime cutoff);

    List<PriceCache> findByProductQueryIgnoreCaseAndPincodeIgnoreCaseAndFetchedAtAfter(String productQuery, String pincode, LocalDateTime cutoff);

    List<PriceCache> findByProductQueryIgnoreCaseOrderByFetchedAtAsc(String productQuery);

    List<PriceCache> findByProductQueryIgnoreCaseAndPincodeIgnoreCaseOrderByFetchedAtAsc(String productQuery, String pincode);

    void deleteByProductQueryIgnoreCase(String productQuery);

    void deleteByProductQueryIgnoreCaseAndPincodeIgnoreCase(String productQuery, String pincode);
}
