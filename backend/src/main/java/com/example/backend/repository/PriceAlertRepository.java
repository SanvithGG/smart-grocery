package com.example.backend.repository;

import com.example.backend.entity.PriceAlert;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PriceAlertRepository extends JpaRepository<PriceAlert, Long> {

    Optional<PriceAlert> findFirstByProductQueryIgnoreCaseAndPincodeIgnoreCaseAndActiveTrue(String productQuery, String pincode);

    Optional<PriceAlert> findFirstByProductQueryIgnoreCaseAndPincodeIsNullAndActiveTrue(String productQuery);

    List<PriceAlert> findByActiveTrueOrderByCreatedAtDesc();
}
