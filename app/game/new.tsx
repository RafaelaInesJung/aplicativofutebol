import { useState, useEffect } from 'react';
import { StyleSheet, Text, View, Pressable, ScrollView, ActivityIndicator, Alert, Image, Platform, TextInput } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { supabase } from '../../lib/supabase';
import { ResponsiveContainer } from '../../components/ResponsiveContainer';
import { AppHeader } from '../../components/AppHeader';

type Member = {
    user_id: string;
    full_name: string;
    role: string;
    level: number;
    avatar_url?: string;
};

import { useTheme } from '../../context/ThemeContext';

export default function NewMatchScreen() {
    const { groupId, groupName } = useLocalSearchParams();
    const [loading, setLoading] = useState(false);
    const [creating, setCreating] = useState(false);
    const [selectedSport, setSelectedSport] = useState('Futsal');
    const [scheduledDate, setScheduledDate] = useState('');
    const [scheduledTime, setScheduledTime] = useState('');
    const [location, setLocation] = useState('');
    const { theme, colors } = useTheme();

    const handleScheduleMatch = async () => {
        if (!scheduledDate || !scheduledTime || !location) {
            Alert.alert('Campos Obrigatórios', 'Por favor, preencha a data, hora e o local.');
            return;
        }

        setCreating(true);
        try {
            // Combine date and time
            // Assuming format DD/MM/YYYY and HH:mm
            const [day, month, year] = scheduledDate.split('/');
            const [hour, minute] = scheduledTime.split(':');

            // ISO format conversion for Supabase
            // Note: This is a simple conversion, might need better validation
            const scheduled_at = new Date(`${year}-${month}-${day}T${hour}:${minute}:00`).toISOString();

            const { data: matchData, error: matchError } = await supabase
                .from('matches')
                .insert({
                    group_id: groupId,
                    status: 'open',
                    sport: selectedSport,
                    scheduled_at: scheduled_at,
                    location: location
                })
                .select()
                .single();

            if (matchError) throw matchError;

            Alert.alert('Sucesso', 'Partida marcada com sucesso!');
            router.replace(`/team/${groupId}`);

        } catch (error: any) {
            console.error(error);
            Alert.alert('Erro ao marcar partida', 'Verifique os dados informados (Data: DD/MM/AAAA, Hora: HH:MM)');
        } finally {
            setCreating(false);
        }
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={{ flex: 1 }}>
                <AppHeader
                    title="MARCAR PARTIDA"
                    showBack={true}
                />
                <ResponsiveContainer>
                    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={Platform.OS === 'web'}>
                        <View style={styles.heroSection}>
                            <View style={styles.heroBadge}>
                                <Text style={styles.heroIcon}>📅</Text>
                            </View>
                            <View>
                                <Text style={[styles.heroTitle, { color: colors.text }]}>Agende o Jogo</Text>
                                <Text style={[styles.heroSubtitle, { color: colors.subText }]}>{groupName}</Text>
                            </View>
                        </View>

                        <View style={styles.formCard}>
                            <View style={styles.sectionHeader}>
                                <Text style={styles.sectionTitle}>ESCOLHA O ESPORTE</Text>
                            </View>

                            <View style={styles.sportGrid}>
                                {['Futsal', 'Fut 7', 'Futebol'].map((sport) => (
                                    <Pressable
                                        key={sport}
                                        style={[
                                            styles.sportOption,
                                            selectedSport === sport && styles.sportOptionSelected
                                        ]}
                                        onPress={() => setSelectedSport(sport)}
                                    >
                                        <Text style={[
                                            styles.sportOptionText,
                                            selectedSport === sport && styles.sportOptionTextSelected
                                        ]}>
                                            {sport}
                                        </Text>
                                        {selectedSport === sport && <View style={styles.activeIndicator} />}
                                    </Pressable>
                                ))}
                            </View>

                            <View style={styles.divider} />

                            <View style={styles.inputStack}>
                                <View style={styles.inputGroup}>
                                    <Text style={styles.inputLabel}>DATA DA PARTIDA</Text>
                                    <View style={styles.inputWrapper}>
                                        <Text style={styles.inputIcon}>📅</Text>
                                        <TextInput
                                            style={styles.textInput}
                                            value={scheduledDate}
                                            onChangeText={setScheduledDate}
                                            placeholder="DD / MM / AAAA"
                                            placeholderTextColor="rgba(255,255,255,0.2)"
                                            keyboardType="numeric"
                                        />
                                    </View>
                                </View>

                                <View style={styles.inputGroup}>
                                    <Text style={styles.inputLabel}>HORÁRIO</Text>
                                    <View style={styles.inputWrapper}>
                                        <Text style={styles.inputIcon}>🕒</Text>
                                        <TextInput
                                            style={styles.textInput}
                                            value={scheduledTime}
                                            onChangeText={setScheduledTime}
                                            placeholder="HH : MM"
                                            placeholderTextColor="rgba(255,255,255,0.2)"
                                            keyboardType="numeric"
                                        />
                                    </View>
                                </View>

                                <View style={styles.inputGroup}>
                                    <Text style={styles.inputLabel}>LOCAL / ARENA</Text>
                                    <View style={styles.inputWrapper}>
                                        <Text style={styles.inputIcon}>📍</Text>
                                        <TextInput
                                            style={styles.textInput}
                                            value={location}
                                            onChangeText={setLocation}
                                            placeholder="Ex: Arena Central"
                                            placeholderTextColor="rgba(255,255,255,0.2)"
                                        />
                                    </View>
                                </View>
                            </View>
                        </View>

                        <View style={styles.actionArea}>
                            <Pressable
                                style={[styles.mainButton, creating && styles.buttonDisabled]}
                                onPress={handleScheduleMatch}
                                disabled={creating}
                            >
                                {creating ? (
                                    <ActivityIndicator color="#000" />
                                ) : (
                                    <Text style={styles.mainButtonText}>MARCAR PARTIDA</Text>
                                )}
                            </Pressable>
                            <Text style={styles.helperText}>Todos os membros receberão uma notificação.</Text>
                        </View>
                    </ScrollView>
                </ResponsiveContainer>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    content: {
        padding: 24,
        paddingTop: 32,
        paddingBottom: 40,
        maxWidth: 600,
        width: '100%',
        alignSelf: 'center',
    },
    heroSection: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 20,
        marginBottom: 32,
    },
    heroBadge: {
        width: 64,
        height: 64,
        borderRadius: 22,
        backgroundColor: Colors.brand.gold,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: Colors.brand.gold,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
    heroIcon: {
        fontSize: 30,
    },
    heroTitle: {
        fontSize: 28,
        fontWeight: '900',
        letterSpacing: -0.5,
        marginBottom: 4,
    },
    heroSubtitle: {
        fontSize: 14,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 1,
        opacity: 0.6,
    },
    formCard: {
        backgroundColor: Colors.brand.purple,
        borderRadius: 32,
        padding: 24,
        borderWidth: 1.5,
        borderColor: 'rgba(255,215,0,0.15)',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.4,
        shadowRadius: 20,
        elevation: 10,
    },
    sectionHeader: {
        marginBottom: 20,
    },
    sectionTitle: {
        color: 'rgba(255,255,255,0.4)',
        fontSize: 11,
        fontWeight: '900',
        letterSpacing: 1.5,
    },
    sportGrid: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 24,
    },
    sportOption: {
        flex: 1,
        height: 52,
        borderRadius: 14,
        backgroundColor: 'rgba(255,255,255,0.05)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
        position: 'relative',
    },
    sportOptionSelected: {
        backgroundColor: 'rgba(255,215,0,0.1)',
        borderColor: 'rgba(255,215,0,0.3)',
    },
    sportOptionText: {
        color: 'rgba(255,255,255,0.4)',
        fontSize: 12,
        fontWeight: '900',
        letterSpacing: 0.5,
    },
    sportOptionTextSelected: {
        color: Colors.brand.gold,
    },
    activeIndicator: {
        position: 'absolute',
        bottom: 8,
        width: 4,
        height: 4,
        borderRadius: 2,
        backgroundColor: Colors.brand.gold,
    },
    divider: {
        height: 1,
        backgroundColor: 'rgba(255,255,255,0.06)',
        marginBottom: 24,
    },
    inputStack: {
        gap: 20,
    },
    inputGroup: {
        gap: 10,
    },
    inputLabel: {
        color: 'rgba(255,255,255,0.4)',
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 1,
    },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.2)',
        borderRadius: 16,
        paddingHorizontal: 16,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    inputIcon: {
        fontSize: 16,
        marginRight: 12,
        opacity: 0.6,
    },
    textInput: {
        flex: 1,
        height: 56,
        color: '#fff',
        fontSize: 15,
        fontWeight: '700',
    },
    actionArea: {
        marginTop: 32,
        gap: 16,
        alignItems: 'center',
    },
    mainButton: {
        width: '100%',
        backgroundColor: Colors.brand.gold,
        height: 64,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: Colors.brand.gold,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.4,
        shadowRadius: 12,
        elevation: 8,
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    mainButtonText: {
        color: '#000',
        fontSize: 17,
        fontWeight: '900',
        letterSpacing: 1,
    },
    helperText: {
        color: 'rgba(255,255,255,0.3)',
        fontSize: 12,
        fontWeight: '600',
    }
});
